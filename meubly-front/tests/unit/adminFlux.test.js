import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/vue";
import API_BASE from "../../src/api/apiBase";

vi.mock("../../src/supabase", () => ({
  supabase: { auth: { getSession: vi.fn() } },
}));

const { supabase } = await import("../../src/supabase");
const api = await import("../../src/api/ingestionAdminApi");
const { default: FluxView } = await import("../../src/views/Admin/flux/listView.vue");

const ok = (body, status = 200) => ({ ok: true, status, json: async () => body });

/** Proposition `n` pour la fiche `pp` ; les champs de la fiche sont repetes, comme dans l'API. */
const candidate = (id, pp, fields = {}) => ({
  match_candidate_id: id,
  score: 0.8,
  partner_product_id: pp,
  partner_name: "Connox",
  external_title: "About A Chair AAC 22",
  variant_label: "Noir",
  external_url: `https://www.connox.fr/${pp}`,
  price: 369,
  furniture_id: `f${id}`,
  furniture_title: `Meuble propose ${id}`,
  furniture_cover_url: null,
  ...fields,
});

// Deux fiches : AAC 22 noir (2 propositions) et Lampe PC (1 proposition).
const CANDIDATES = [
  candidate(1, "pp1", { score: 0.86 }),
  candidate(2, "pp1", { score: 0.75 }),
  candidate(3, "pp2", { external_title: "Lampe PC", variant_label: null, partner_name: "Fleux" }),
];

beforeEach(() => {
  vi.restoreAllMocks();
  supabase.auth.getSession.mockResolvedValue({
    data: { session: { access_token: "tok" } },
    error: null,
  });
});

describe("ingestionAdminApi", () => {
  it.each([
    ["listIngestionRuns", [], "/admin/ingestion-runs?limit=50", "GET"],
    ["getIngestionSummary", [], "/admin/ingestion-summary", "GET"],
    ["listMatchCandidates", [], "/admin/match-candidates?status=pending", "GET"],
    ["acceptMatchCandidate", [7], "/admin/match-candidates/7/accept", "POST"],
    ["rejectMatchCandidate", [7], "/admin/match-candidates/7/reject", "POST"],
  ])("%s appelle %s avec le jeton", async (name, args, path, method) => {
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValue(ok(null, 204));
    await api[name](...args);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_BASE}${path}`);
    expect(init.method ?? "GET").toBe(method);
    expect(init.headers.Authorization).toBe("Bearer tok");
  });
});

describe("ecran Flux", () => {
  /** Reseau simule : resume, executions, candidats ; `decision` repond aux POST. */
  function mockNetwork({ candidates = CANDIDATES, decision = ok(null, 204) } = {}) {
    return vi.spyOn(global, "fetch").mockImplementation(async (url, init = {}) => {
      if (init.method === "POST") return decision;
      if (url.includes("ingestion-summary")) {
        return ok({
          partners: [
            {
              partner_id: "p1",
              partner_name: "Nordic Nest",
              is_active: true,
              last_run_status: "partial",
              last_run_at: "2026-12-03T14:13:16Z",
              active_offers: 1994,
              stale_offers: 0,
            },
          ],
          uncategorized_count: 12,
        });
      }
      if (url.includes("ingestion-runs")) return ok([]);
      return ok(candidates);
    });
  }

  const posts = (fetchMock) =>
    fetchMock.mock.calls.filter(([, init]) => init?.method === "POST").map(([url]) => url);

  it("regroupe les propositions par fiche marchande, variante affichee", async () => {
    mockNetwork();
    render(FluxView);
    expect(
      await screen.findByRole("heading", { name: /Rapprochements à décider \(2 fiches\)/ })
    ).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /About A Chair AAC 22/ })).toHaveLength(1);
    expect(screen.getByText(/^Noir/)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Accepter/ })).toHaveLength(3);
    expect(screen.getByText(/12 meubles sans catégorie/)).toBeTruthy();
  });

  it("Accepter une proposition retire toute la fiche", async () => {
    const fetchMock = mockNetwork();
    render(FluxView);
    await fireEvent.click(await screen.findByRole("button", { name: /Accepter Meuble propose 1/ }));
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: /About A Chair AAC 22/ })).toBeNull()
    );
    expect(posts(fetchMock)).toEqual([`${API_BASE}/admin/match-candidates/1/accept`]);
    expect(screen.getByRole("link", { name: "Lampe PC" })).toBeTruthy();
  });

  it("Aucune ne correspond refuse toutes les propositions de la fiche", async () => {
    const fetchMock = mockNetwork();
    render(FluxView);
    await fireEvent.click(
      await screen.findByRole("button", { name: /Aucune ne correspond.*About A Chair AAC 22/ })
    );
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: /About A Chair AAC 22/ })).toBeNull()
    );
    expect(posts(fetchMock)).toEqual([
      `${API_BASE}/admin/match-candidates/1/reject`,
      `${API_BASE}/admin/match-candidates/2/reject`,
    ]);
  });

  it("une erreur d'API affiche un message et laisse la fiche", async () => {
    mockNetwork({
      decision: {
        ok: false,
        status: 409,
        json: async () => ({ error: "Rapprochement deja decide" }),
      },
    });
    render(FluxView);
    await fireEvent.click(await screen.findByRole("button", { name: /Accepter Meuble propose 3/ }));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringContaining("Rapprochement deja decide")
    );
    expect(screen.getByRole("link", { name: "Lampe PC" })).toBeTruthy();
  });

  it("pagine les fiches par 10", async () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      candidate(i + 1, `pp${i + 1}`, { external_title: `Fiche ${i + 1}` })
    );
    mockNetwork({ candidates: many });
    render(FluxView);
    await screen.findByRole("link", { name: "Fiche 1" });
    expect(screen.getAllByRole("link", { name: /^Fiche/ })).toHaveLength(10);
    await fireEvent.click(screen.getByRole("button", { name: "Fiches suivantes" }));
    expect(
      screen.getAllByRole("link", { name: /^Fiche/ }).map((a) => a.textContent.trim())
    ).toEqual(["Fiche 11", "Fiche 12"]);
  });
});
