import request from "supertest";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { adminClient, createTestUser } from "./helpers.js";
import { ingestionRepository as repo } from "../../repositories/ingestionRepository.js";
import { runPartner } from "../../ingestion/run.js";

// Chaise Demo noyer (seed) : une seule offre active (Demo Design Nord).
const NOYER = "f0000000-0000-4000-8000-000000000012";
const TAG = `MatchTest${Date.now()}`;

describe("decisions de rapprochement via l'API (base locale)", () => {
  let app;
  let adminUser;
  let partner;
  const admin = adminClient();
  const auth = () => ({ Authorization: `Bearer ${adminUser.token}` });

  /** Fiche marchande sans EAN et un candidat en attente vers la chaise noyer. */
  async function pendingCandidate(externalId) {
    const item = {
      externalId,
      pageId: `/${externalId}/`,
      url: `https://shop.test/${externalId}`,
      pageUpdatedAt: null,
      brand: TAG,
      productTitle: `Chaise Demo noyer ${TAG}`,
      variantLabel: "",
      gtin: null,
      manufacturerRef: null,
      price: 333,
      availability: "in_stock",
      images: [],
      description: null,
      attributes: {},
      weightKg: null,
      categoryHint: null,
    };
    const ppId = await repo.upsertPartnerProduct(partner.partner_id, item, null);
    const { data, error } = await admin
      .from("match_candidate")
      .insert({ partner_product_id: ppId, furniture_id: NOYER, score: 0.8 })
      .select("match_candidate_id")
      .single();
    if (error) throw error;
    return { id: data.match_candidate_id, item };
  }

  const nbOffers = async () =>
    (await admin.from("furniture").select("cached_nb_offers").eq("furniture_id", NOYER).single())
      .data.cached_nb_offers;

  const partnerOffers = async () =>
    (await admin.from("offer").select("status, price").eq("partner_id", partner.partner_id)).data;

  beforeAll(async () => {
    ({ app } = await import("../../app.js"));
    adminUser = await createTestUser();
    await admin.from("profile").update({ role: "ADMIN" }).eq("user_id", adminUser.id);
    const { data, error } = await admin
      .from("partner")
      .insert({ name: TAG, adapter: "shopify" })
      .select()
      .single();
    if (error) throw error;
    partner = data;
  });

  afterAll(async () => {
    await admin.from("ingestion_run").delete().eq("partner_id", partner.partner_id);
    await admin.from("partner").delete().eq("partner_id", partner.partner_id); // cascade
    await admin.auth.admin.deleteUser(adminUser.id);
  });

  it("accepter cree une offre active chez le bon marchand et ajoute 1 offre au meuble", async () => {
    const before = await nbOffers();
    const { id } = await pendingCandidate(`acc-${TAG}`);

    const res = await request(app).post(`/api/v1/admin/match-candidates/${id}/accept`).set(auth());
    expect(res.status).toBe(204);
    expect(await partnerOffers()).toEqual([{ status: "active", price: 333 }]);
    expect(await nbOffers()).toBe(before + 1);
    const { data } = await admin
      .from("match_candidate")
      .select("status, decided_by")
      .eq("match_candidate_id", id)
      .single();
    expect(data).toEqual({ status: "accepted", decided_by: adminUser.id });

    const again = await request(app)
      .post(`/api/v1/admin/match-candidates/${id}/accept`)
      .set(auth());
    expect(again.status).toBe(409);
  });

  it("une fiche acceptee garde son offre a jour a la collecte suivante", async () => {
    const { data: pp } = await admin
      .from("partner_product")
      .select("raw_payload")
      .eq("partner_id", partner.partner_id)
      .eq("external_id", `acc-${TAG}`)
      .single();
    await runPartner({
      partner,
      adapter: {
        async *listItems() {
          // raw_payload garde tout l'article sauf images et description
          yield { ...pp.raw_payload, images: [], description: null, price: 300 };
        },
      },
      brands: new Set(),
      repo,
      fetchText: async () => "",
    });
    expect(await partnerOffers()).toEqual([{ status: "active", price: 300 }]);
  });

  it("refuser ne cree rien", async () => {
    const before = await nbOffers();
    const { id } = await pendingCandidate(`rej-${TAG}`);
    const res = await request(app).post(`/api/v1/admin/match-candidates/${id}/reject`).set(auth());
    expect(res.status).toBe(204);
    expect(await nbOffers()).toBe(before);
    expect(await partnerOffers()).toHaveLength(1); // seulement celle du test precedent
  });

  it("liste les candidats en attente avec le marchand et le meuble", async () => {
    const { id } = await pendingCandidate(`list-${TAG}`);
    const res = await request(app).get("/api/v1/admin/match-candidates").set(auth());
    expect(res.status).toBe(200);
    expect(res.body.find((c) => c.match_candidate_id === id)).toMatchObject({
      partner_name: TAG,
      partner_product_id: expect.any(String),
      variant_label: null,
      price: 333,
      furniture_id: NOYER,
      furniture_title: "Chaise Demo noyer",
    });
  });

  it("rend le resume et les executions", async () => {
    const summary = await request(app).get("/api/v1/admin/ingestion-summary").set(auth());
    expect(summary.status).toBe(200);
    expect(summary.body.partners.find((p) => p.partner_name === TAG)).toMatchObject({
      active_offers: 1,
      last_run_status: "succeeded",
    });
    expect(typeof summary.body.uncategorized_count).toBe("number");
    const runs = await request(app).get("/api/v1/admin/ingestion-runs?limit=5").set(auth());
    expect(runs.body.some((r) => r.partner_name === TAG)).toBe(true);
  });
});
