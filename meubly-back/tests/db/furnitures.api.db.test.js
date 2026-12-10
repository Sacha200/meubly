import request from "supertest";
import { describe, it, expect, beforeAll } from "vitest";

// Bascule phase 3 : chaque meuble porte son product_id pour ouvrir la fiche /produit/<id>.
// Le filtre des meubles sans produit (furnitureRepository.search) ne sert qu'en prod entre la
// fusion et le db push de phase3_contract : apres la migration, un tel meuble ne peut plus exister.
describe("API meubles apres la bascule (base locale)", () => {
  let app;

  beforeAll(async () => {
    ({ app } = await import("../../app.js"));
  });

  it("renvoie le product_id de chaque meuble", async () => {
    const res = await request(app).get("/api/v1/furnitures?q=Chaise%20Demo");
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    for (const item of res.body.items) expect(item.product_id).toBeTruthy();
  });
});
