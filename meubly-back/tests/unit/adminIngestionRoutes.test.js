import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { bearer, mockAuth, USERS } from "../helpers/authMock.js";

const supabase = vi.hoisted(() => ({ auth: { getUser: vi.fn() }, from: vi.fn() }));
vi.mock("../../supabase.js", () => ({ supabase }));
vi.mock("../../repositories/userRepository.js", () => ({
  userRepository: { findRoleByUserId: vi.fn() },
}));
vi.mock("../../repositories/ingestionRepository.js");

const { app } = await import("../../app.js");
const { userRepository } = await import("../../repositories/userRepository.js");
const { ingestionRepository: repo } = await import("../../repositories/ingestionRepository.js");

const ROUTES = [
  ["get", "/api/v1/admin/ingestion-runs"],
  ["get", "/api/v1/admin/ingestion-summary"],
  ["get", "/api/v1/admin/match-candidates"],
  ["post", "/api/v1/admin/match-candidates/7/accept"],
  ["post", "/api/v1/admin/match-candidates/7/reject"],
];

const PENDING = {
  match_candidate_id: 7,
  status: "pending",
  furniture_id: "f1",
  partner_product: {
    partner_product_id: "pp1",
    partner_id: "p1",
    raw_payload: { url: "https://shop.test/x", price: 10 },
    last_seen_at: "2026-12-01T00:00:00Z",
  },
};

const call = (method, path, kind) => {
  const req = request(app)[method](path);
  return kind ? req.set("Authorization", bearer(kind)) : req;
};

describe("supervision de la collecte (admin)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth(supabase, userRepository);
    repo.listRuns.mockResolvedValue([]);
    repo.partnerSummaries.mockResolvedValue([]);
    repo.uncategorizedCount.mockResolvedValue(3);
    repo.listCandidates.mockResolvedValue([]);
    repo.findCandidate.mockResolvedValue(PENDING);
    repo.decideCandidate.mockResolvedValue(true);
  });

  it.each(ROUTES)("%s %s : 401 sans jeton, 403 pour un compte non admin", async (method, path) => {
    expect((await call(method, path)).status).toBe(401);
    expect((await call(method, path, "user")).status).toBe(403);
    expect(repo.decideCandidate).not.toHaveBeenCalled();
  });

  it("rend le resume avec le nombre de meubles a reclasser", async () => {
    const res = await call("get", "/api/v1/admin/ingestion-summary", "admin");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ partners: [], uncategorized_count: 3 });
  });

  it("transmet la limite et le statut par defaut", async () => {
    await call("get", "/api/v1/admin/ingestion-runs", "admin");
    expect(repo.listRuns).toHaveBeenCalledWith(50);
    await call("get", "/api/v1/admin/match-candidates", "admin");
    expect(repo.listCandidates).toHaveBeenCalledWith("pending");
    expect((await call("get", "/api/v1/admin/match-candidates?status=x", "admin")).status).toBe(
      400
    );
  });

  it("accepte : decide, rattache, cree l'offre a la date de lecture, refuse les autres", async () => {
    const res = await call("post", "/api/v1/admin/match-candidates/7/accept", "admin");
    expect(res.status).toBe(204);
    expect(repo.decideCandidate).toHaveBeenCalledWith(7, "accepted", USERS.admin.id);
    expect(repo.linkPartnerProduct).toHaveBeenCalledWith("pp1", "f1");
    expect(repo.upsertOffer).toHaveBeenCalledWith(
      "f1",
      "p1",
      PENDING.partner_product.raw_payload,
      new Date("2026-12-01T00:00:00Z")
    );
    expect(repo.rejectOtherCandidates).toHaveBeenCalledWith("pp1", 7, USERS.admin.id);
  });

  it.each(["accept", "reject"])("%s : 409 sur un candidat deja decide", async (action) => {
    repo.findCandidate.mockResolvedValue({ ...PENDING, status: "rejected" });
    const res = await call("post", `/api/v1/admin/match-candidates/7/${action}`, "admin");
    expect(res.status).toBe(409);
    expect(repo.decideCandidate).not.toHaveBeenCalled();
  });

  it("409 si un autre admin a decide entre-temps, sans rien rattacher", async () => {
    repo.decideCandidate.mockResolvedValue(false);
    const res = await call("post", "/api/v1/admin/match-candidates/7/accept", "admin");
    expect(res.status).toBe(409);
    expect(repo.linkPartnerProduct).not.toHaveBeenCalled();
  });

  it("404 pour un candidat inconnu, 400 pour un identifiant invalide", async () => {
    repo.findCandidate.mockResolvedValue(null);
    expect((await call("post", "/api/v1/admin/match-candidates/7/reject", "admin")).status).toBe(
      404
    );
    expect((await call("post", "/api/v1/admin/match-candidates/x/reject", "admin")).status).toBe(
      400
    );
  });
});
