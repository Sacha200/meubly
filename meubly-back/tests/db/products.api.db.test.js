import request from "supertest";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { adminClient } from "./helpers.js";

// Seed (tache 1) : Chaise Demo (chene : Nord 320 + Sud 299 ; noyer : Nord 349) et
// Lampe Demo (blanc : Nord 189 + Sud 179 ; noir : Sud 179), marque "Demo Studio".
// La base locale peut contenir des produits reels : les listes sont filtrees sur la marque.
const CHAISE = "e0000000-0000-4000-8000-000000000001";
const LAMPE = "e0000000-0000-4000-8000-000000000002";
const CHAISE_CHENE = "f0000000-0000-4000-8000-000000000011";
const LAMPE_BLANC = "f0000000-0000-4000-8000-000000000021";
const NORD = "d0000000-0000-4000-8000-000000000003";
const DEMO = "brand=Demo%20Studio";

describe("API produits (base locale)", () => {
  let app;
  const admin = adminClient();

  /** Passe des offres en stale (ou les remet actives) ; la vue et les caches suivent. */
  async function setStatus(filter, status) {
    let query = admin.from("offer").update({ status });
    for (const [column, value] of Object.entries(filter)) query = query.eq(column, value);
    const { error } = await query;
    if (error) throw error;
  }

  const chaiseFurniture = async () =>
    (await admin.from("furniture").select("furniture_id").eq("product_id", CHAISE)).data.map(
      (f) => f.furniture_id
    );

  beforeAll(async () => {
    ({ app } = await import("../../app.js"));
  });

  afterAll(async () => {
    await setStatus({ furniture_id: LAMPE_BLANC, partner_id: NORD }, "active");
    for (const id of await chaiseFurniture()) await setStatus({ furniture_id: id }, "active");
  });

  it("liste les 2 produits du seed avec leurs chiffres", async () => {
    const res = await request(app).get(`/api/v1/products?${DEMO}&sort=price_asc`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items.map((p) => [p.title, p.min_price, p.best_gap, p.nb_partners])).toEqual([
      ["Lampe Demo", 179, 10, 2],
      ["Chaise Demo", 299, 21, 2],
    ]);
    expect(res.body.items[1]).toMatchObject({ nb_variants: 2, category_ids: [] });
  });

  it("filtre par titre", async () => {
    const res = await request(app).get(`/api/v1/products?${DEMO}&q=chaise`);
    expect(res.body.items.map((p) => p.product_id)).toEqual([CHAISE]);
  });

  it("multi=true ne garde que les produits vendus par 2 marchands ou plus", async () => {
    await setStatus({ furniture_id: LAMPE_BLANC, partner_id: NORD }, "stale");
    try {
      const res = await request(app).get(`/api/v1/products?${DEMO}&multi=true`);
      expect(res.body.items.map((p) => p.product_id)).toEqual([CHAISE]);
    } finally {
      await setStatus({ furniture_id: LAMPE_BLANC, partner_id: NORD }, "active");
    }
  });

  it("detaille un produit et ses variantes, la moins chere d'abord", async () => {
    const res = await request(app).get(`/api/v1/products/${CHAISE}`);
    expect(res.status).toBe(200);
    expect(res.body.product).toMatchObject({
      title: "Chaise Demo",
      designer: "A. Designer",
      category_ids: [],
    });
    expect(res.body.variants.map((v) => [v.variant_label, v.cached_min_price])).toEqual([
      ["Chene", 299],
      ["Noyer", 349],
    ]);
    expect(res.body.variants[0]).toMatchObject({ gtin: "3700000000013", images: [] });
  });

  it("un produit sans offre active quitte la liste mais reste consultable", async () => {
    const ids = await chaiseFurniture();
    for (const id of ids) await setStatus({ furniture_id: id }, "stale");
    try {
      const list = await request(app).get(`/api/v1/products?${DEMO}`);
      expect(list.body.items.map((p) => p.product_id)).toEqual([LAMPE]);
      const detail = await request(app).get(`/api/v1/products/${CHAISE}`);
      expect(detail.status).toBe(200);
      expect(detail.body.variants.every((v) => v.cached_nb_offers === 0)).toBe(true);
    } finally {
      for (const id of ids) await setStatus({ furniture_id: id }, "active");
    }
  });

  it("rend 404 pour un produit inconnu", async () => {
    const res = await request(app).get("/api/v1/products/e0000000-0000-4000-8000-0000000000ff");
    expect(res.status).toBe(404);
  });

  it("rend une serie d'historique par marchand", async () => {
    const res = await request(app).get(`/api/v1/furnitures/${CHAISE_CHENE}/price-history`);
    expect(res.status).toBe(200);
    expect(res.body.series.map((s) => s.partner_name).sort()).toEqual([
      "Demo Design Nord",
      "Demo Design Sud",
    ]);
    expect(res.body.series.every((s) => s.points.length >= 1)).toBe(true);
  });
});
