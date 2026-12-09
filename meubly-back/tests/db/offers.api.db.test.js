import request from "supertest";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { adminClient } from "./helpers.js";

const NORD = "d0000000-0000-4000-8000-000000000003";
const SUD = "d0000000-0000-4000-8000-000000000004";

describe("offres d'un meuble via l'API (base locale)", () => {
  let app;
  let furnitureId;
  const admin = adminClient();

  beforeAll(async () => {
    ({ app } = await import("../../app.js"));
    const { data, error: furnitureError } = await admin
      .from("furniture")
      .insert({ title: "offres-api-test", product_id: "e0000000-0000-4000-8000-000000000001" })
      .select("furniture_id")
      .single();
    if (furnitureError) throw furnitureError;
    furnitureId = data.furniture_id;

    const { error } = await admin.from("offer").insert(
      [
        {
          furniture_id: furnitureId,
          partner_id: NORD,
          url_website: "https://design-nord.example/api-offers",
          price: 599,
          shipping_cost: 49,
          eco_fee: 6.5,
          availability: "in_stock",
          delivery_min_days: 7,
          delivery_max_days: 14,
          delivery_mode: "room_of_choice",
          assembly_included: false,
          return_days: 365,
          status: "active",
        },
        {
          furniture_id: furnitureId,
          partner_id: SUD,
          url_website: "https://design-sud.example/api-offers",
          price: 549,
          shipping_cost: 0,
          status: "active",
        },
        {
          furniture_id: furnitureId,
          partner_id: SUD,
          url_website: "https://design-sud.example/api-offers-refurbished",
          price: 579,
          availability: "out_of_stock",
          condition: "refurbished",
          seller_name: "Atelier Demo",
          status: "active",
        },
        {
          furniture_id: furnitureId,
          partner_id: NORD,
          url_website: "https://design-nord.example/api-stale",
          price: 1,
          shipping_cost: 0,
          status: "stale",
          seller_name: "api-stale",
        },
      ],
      { defaultToNull: false }
    );
    if (error) throw error;
  });

  afterAll(async () => {
    if (!furnitureId) return;
    const { error } = await admin.from("furniture").delete().eq("furniture_id", furnitureId);
    if (error) throw error;
  });

  it("ne renvoie que les offres actives, par prix total croissant, total inconnu en dernier", async () => {
    const res = await request(app).get(`/api/v1/furnitures/${furnitureId}/offers`);
    expect(res.status).toBe(200);
    expect(res.body.map((o) => [o.partner.name, o.total_price])).toEqual([
      ["Demo Design Sud", 549],
      ["Demo Design Nord", 648],
      ["Demo Design Sud", null],
    ]);
    expect(res.body[0].is_best_price).toBe(true);
  });

  it("expose les conditions d'achat et le statut affilie, omet is_active", async () => {
    const res = await request(app).get(`/api/v1/furnitures/${furnitureId}/offers`);
    const nord = res.body.find((o) => o.partner.name === "Demo Design Nord");
    expect(nord).toMatchObject({
      price: 599,
      shipping_cost: 49,
      eco_fee: 6.5,
      availability: "in_stock",
      delivery_min_days: 7,
      delivery_max_days: 14,
      delivery_mode: "room_of_choice",
      assembly_included: false,
      return_days: 365,
      condition: "new",
      seller_name: null,
      partner: { name: "Demo Design Nord", is_affiliate: false },
    });
    expect(nord.last_seen_at).toBeTruthy();
    expect(nord).not.toHaveProperty("is_active");
  });
});
