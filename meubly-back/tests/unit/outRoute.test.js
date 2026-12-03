import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../../app.js";
import { offerRepository } from "../../repositories/offerRepository.js";
import { clickOutRepository } from "../../repositories/clickOutRepository.js";

vi.mock("../../repositories/offerRepository.js");
vi.mock("../../repositories/clickOutRepository.js");

const OFFER = "a0000000-0000-4000-8000-000000000001";
const URL_OK = "https://www.connox.fr/products/hay-pouf?variant=1";

describe("GET /api/v1/out/:offerId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clickOutRepository.insert.mockResolvedValue(undefined);
  });

  it("redirige vers le marchand (302) sans referer et compte le clic", async () => {
    offerRepository.findActiveById.mockResolvedValue({ offer_id: OFFER, url_website: URL_OK });
    const res = await request(app).get(`/api/v1/out/${OFFER}`);
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(URL_OK);
    expect(res.headers["referrer-policy"]).toBe("no-referrer");
    expect(clickOutRepository.insert).toHaveBeenCalledWith({ offerId: OFFER, userId: null });
  });

  it("refuse un identifiant invalide (400)", async () => {
    const res = await request(app).get("/api/v1/out/abc");
    expect(res.status).toBe(400);
    expect(offerRepository.findActiveById).not.toHaveBeenCalled();
  });

  it.each([
    ["absente ou non active", null],
    ["a l'adresse non web", { offer_id: OFFER, url_website: "javascript:alert(1)" }],
    ["sans adresse", { offer_id: OFFER, url_website: null }],
  ])("rend 404 pour une offre %s, sans compter de clic", async (_, offer) => {
    offerRepository.findActiveById.mockResolvedValue(offer);
    const res = await request(app).get(`/api/v1/out/${OFFER}`);
    expect(res.status).toBe(404);
    expect(clickOutRepository.insert).not.toHaveBeenCalled();
  });

  it("redirige quand meme si le clic ne peut pas etre enregistre", async () => {
    offerRepository.findActiveById.mockResolvedValue({ offer_id: OFFER, url_website: URL_OK });
    clickOutRepository.insert.mockRejectedValue(new Error("base indisponible"));
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await request(app).get(`/api/v1/out/${OFFER}`);
    expect(res.status).toBe(302);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
