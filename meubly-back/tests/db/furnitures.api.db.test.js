import request from "supertest";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { adminClient } from "./helpers.js";

// Bascule phase 3 : l'accueil ne montre que les meubles rattaches a un produit,
// et chaque meuble porte son product_id pour ouvrir la fiche /produit/<id>.
const TITLE = "Meuble orphelin test bascule";

describe("API meubles apres la bascule (base locale)", () => {
  let app;
  let orphanId;
  const admin = adminClient();

  beforeAll(async () => {
    ({ app } = await import("../../app.js"));
    const { data, error } = await admin
      .from("furniture")
      .insert({ title: TITLE })
      .select("furniture_id")
      .single();
    if (error) throw error;
    orphanId = data.furniture_id;
  });

  afterAll(async () => {
    await admin.from("furniture").delete().eq("furniture_id", orphanId);
  });

  it("n'affiche pas un meuble sans produit", async () => {
    const res = await request(app).get(`/api/v1/furnitures?q=${encodeURIComponent(TITLE)}`);
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([]);
  });

  it("renvoie le product_id de chaque meuble", async () => {
    const res = await request(app).get("/api/v1/furnitures?q=Chaise%20Demo");
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    for (const item of res.body.items) expect(item.product_id).toBeTruthy();
  });
});
