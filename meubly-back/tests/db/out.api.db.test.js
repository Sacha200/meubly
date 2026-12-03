import request from "supertest";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { adminClient, createTestUser } from "./helpers.js";

// Seed : Chaise Demo chene vendue par Demo Design Nord (offre active).
const CHAISE_CHENE = "f0000000-0000-4000-8000-000000000011";
const NORD = "d0000000-0000-4000-8000-000000000003";

describe("clic sortant (base locale)", () => {
  let app;
  let offer;
  let staleOfferId;
  let user;
  const admin = adminClient();

  const clicks = async (offerId) =>
    (await admin.from("click_out").select("user_id").eq("offer_id", offerId)).data;

  beforeAll(async () => {
    ({ app } = await import("../../app.js"));
    ({ data: offer } = await admin
      .from("offer")
      .select("offer_id, url_website")
      .eq("furniture_id", CHAISE_CHENE)
      .eq("partner_id", NORD)
      .single());
    const { data: stale, error } = await admin
      .from("offer")
      .insert({
        furniture_id: CHAISE_CHENE,
        partner_id: NORD,
        url_website: "https://design-nord.example/out-stale",
        price: 1,
        status: "stale",
        seller_name: "out-stale",
      })
      .select("offer_id")
      .single();
    if (error) throw error;
    staleOfferId = stale.offer_id;
    user = await createTestUser();
    await admin.from("click_out").delete().eq("offer_id", offer.offer_id);
  });

  afterAll(async () => {
    await admin.from("click_out").delete().eq("offer_id", offer.offer_id);
    await admin.from("offer").delete().eq("offer_id", staleOfferId);
    await admin.auth.admin.deleteUser(user.id);
  });

  it("un 302 cree exactement une ligne click_out, anonyme", async () => {
    const res = await request(app).get(`/api/v1/out/${offer.offer_id}`);
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(offer.url_website);
    expect(await clicks(offer.offer_id)).toEqual([{ user_id: null }]);
  });

  it("renseigne user_id quand un jeton valide est present", async () => {
    await admin.from("click_out").delete().eq("offer_id", offer.offer_id);
    const res = await request(app)
      .get(`/api/v1/out/${offer.offer_id}`)
      .set("Authorization", `Bearer ${user.token}`);
    expect(res.status).toBe(302);
    expect(await clicks(offer.offer_id)).toEqual([{ user_id: user.id }]);
  });

  it("refuse une offre perimee (404) sans compter de clic", async () => {
    const res = await request(app).get(`/api/v1/out/${staleOfferId}`);
    expect(res.status).toBe(404);
    expect(await clicks(staleOfferId)).toEqual([]);
  });
});
