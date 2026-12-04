import { describe, it, expect, vi, beforeEach } from "vitest";
import API_BASE from "../../src/api/apiBase";
import {
  listProducts,
  getProduct,
  getPriceHistory,
  outUrl,
  productLink,
} from "../../src/api/productsApi";

const ok = (body) => ({ ok: true, status: 200, json: async () => body });

describe("productsApi", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("listProducts passe les parametres tels quels et omet les vides", async () => {
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValue(ok({ items: [] }));
    await listProducts({ q: "hay", page: 2, brand: "", multi: undefined });
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE}/products?q=hay&page=2`);
  });

  it("getProduct et getPriceHistory visent les bonnes routes", async () => {
    const fetchMock = vi.spyOn(global, "fetch").mockResolvedValue(ok({}));
    await getProduct("p1");
    await getPriceHistory("f1");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      `${API_BASE}/products/p1`,
      `${API_BASE}/furnitures/f1/price-history`,
    ]);
  });

  it("leve le message du back en cas d'erreur", async () => {
    vi.spyOn(global, "fetch").mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ error: "Produit introuvable" }),
    });
    await expect(getProduct("x")).rejects.toThrow("Produit introuvable");
  });

  it("outUrl rend l'adresse absolue du clic sortant", () => {
    expect(outUrl("o1")).toBe(`${API_BASE}/out/o1`);
  });

  it("productLink mene a la fiche produit sur la variante du meuble", () => {
    expect(productLink({ product_id: "p1", furniture_id: "f1" })).toEqual({
      name: "Product",
      params: { productId: "p1" },
      query: { variante: "f1" },
    });
  });
});
