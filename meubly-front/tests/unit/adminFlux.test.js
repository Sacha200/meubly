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

const CANDIDATES = [
  {
    match_candidate_id: 1,
    score: 0.82,
    partner_name: "Nordic Nest",
    external_title: "Chaise About A Chair",
    external_url: "https://www.nordicnest.fr/x/",
    price: 199,
    furniture_id: "f1",
    furniture_title: "About A Chair AAC 22",
    furniture_cover_url: "https://img.test/1.jpg",
  },
  {
    match_candidate_id: 2,
    score: 0.71,
    partner_name: "Fleux",
    external_title: "Lampe PC",
    external_url: "https://www.fleux.com/y",
    price: 89,
    furniture_id: "f2",
    furniture_title: "PC Portable",
    furniture_cover_url: null,
  },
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
  function mockNetwork(decision = ok(null, 204)) {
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
      return ok(CANDIDATES);
    });
  }

  it("affiche le resume et une ligne par candidat", async () => {
    mockNetwork();
    render(FluxView);
    expect(await screen.findByRole("link", { name: "Chaise About A Chair" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Lampe PC" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /Accepter/ })).toHaveLength(2);
    expect(screen.getByText(/12 meubles sans catégorie/)).toBeTruthy();
  });

  it("Accepter appelle l'API puis retire la ligne", async () => {
    const fetchMock = mockNetwork();
    render(FluxView);
    await fireEvent.click(await screen.findByRole("button", { name: /Accepter.*Chaise About/ }));
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Chaise About A Chair" })).toBeNull()
    );
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
    expect(post[0]).toBe(`${API_BASE}/admin/match-candidates/1/accept`);
    expect(screen.getByRole("link", { name: "Lampe PC" })).toBeTruthy();
  });

  it("une erreur d'API affiche un message et laisse la ligne", async () => {
    mockNetwork({
      ok: false,
      status: 409,
      json: async () => ({ error: "Rapprochement deja decide" }),
    });
    render(FluxView);
    await fireEvent.click(await screen.findByRole("button", { name: /Refuser.*Lampe PC/ }));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      expect.stringContaining("Rapprochement deja decide")
    );
    expect(screen.getByRole("link", { name: "Lampe PC" })).toBeTruthy();
  });
});
