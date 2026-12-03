import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../../app.js";
import { productRepository } from "../../repositories/productRepository.js";
import { priceHistoryRepository } from "../../repositories/priceHistoryRepository.js";

vi.mock("../../repositories/productRepository.js");
vi.mock("../../repositories/priceHistoryRepository.js");

const ID = "e0000000-0000-4000-8000-000000000001";

describe("routes produits", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    productRepository.search.mockResolvedValue({ items: [], total: 0 });
  });

  it.each([["page_size=500"], ["sort=xyz"], ["category=abc"], ["min_price=-1"], ["multi=oui"]])(
    "refuse %s (400) sans interroger la base",
    async (params) => {
      const res = await request(app).get(`/api/v1/products?${params}`);
      expect(res.status).toBe(400);
      expect(productRepository.search).not.toHaveBeenCalled();
    }
  );

  it("transmet les valeurs par defaut", async () => {
    const res = await request(app).get("/api/v1/products");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], total: 0, page: 1, page_size: 24 });
    expect(productRepository.search).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, pageSize: 24, sort: "gap_desc", multi: false })
    );
  });

  it("convertit les filtres", async () => {
    await request(app).get(
      `/api/v1/products?q=%20chaise%20&category=${ID}&min_price=10&multi=true&sort=newest&page=2&page_size=12`
    );
    expect(productRepository.search).toHaveBeenCalledWith({
      q: "chaise",
      category: ID,
      brand: undefined,
      minPrice: 10,
      maxPrice: undefined,
      multi: true,
      sort: "newest",
      page: 2,
      pageSize: 12,
    });
  });

  it("rend 404 pour un produit inconnu", async () => {
    productRepository.findById.mockResolvedValue(null);
    const res = await request(app).get(`/api/v1/products/${ID}`);
    expect(res.status).toBe(404);
  });

  it("refuse un identifiant de produit invalide (400)", async () => {
    const res = await request(app).get("/api/v1/products/abc");
    expect(res.status).toBe(400);
    expect(productRepository.findById).not.toHaveBeenCalled();
  });

  it("regroupe l'historique de prix par marchand", async () => {
    priceHistoryRepository.findForFurniture.mockResolvedValue([
      { partner_name: "Connox", observed_at: "2026-12-01", price: 100 },
      { partner_name: "Fleux", observed_at: "2026-12-01", price: 110 },
      { partner_name: "Connox", observed_at: "2026-12-02", price: 90 },
    ]);
    const res = await request(app).get(`/api/v1/furnitures/${ID}/price-history`);
    expect(res.status).toBe(200);
    expect(res.body.series).toEqual([
      {
        partner_name: "Connox",
        points: [
          { observed_at: "2026-12-01", price: 100 },
          { observed_at: "2026-12-02", price: 90 },
        ],
      },
      { partner_name: "Fleux", points: [{ observed_at: "2026-12-01", price: 110 }] },
    ]);
    const since = priceHistoryRepository.findForFurniture.mock.calls[0][1];
    expect(Date.now() - since.getTime()).toBeCloseTo(365 * 24 * 3600 * 1000, -5);
  });
});
