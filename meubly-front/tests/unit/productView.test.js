import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/vue";
import { createRouter, createMemoryHistory } from "vue-router";
import { createPinia } from "pinia";

vi.mock("../../src/supabase", () => ({
  supabase: { auth: { getSession: vi.fn(), onAuthStateChange: vi.fn() } },
}));

vi.mock("../../src/api/productsApi", async (importOriginal) => ({
  ...(await importOriginal()),
  getProduct: vi.fn(),
  getPriceHistory: vi.fn(),
  listProducts: vi.fn(),
}));
vi.mock("../../src/api/offersApi", () => ({ getFurnitureOffers: vi.fn() }));
vi.mock("../../src/api/favoritesApi", () => ({
  addFavorite: vi.fn(),
  removeFavorite: vi.fn(),
  getUserFavorites: vi.fn().mockResolvedValue([]),
}));

const productsApi = await import("../../src/api/productsApi");
const { getFurnitureOffers } = await import("../../src/api/offersApi");
const { default: ProductView } = await import("../../src/views/ProductView.vue");

const PRODUCT = {
  product: {
    product_id: "p1",
    brand: "HAY",
    title: "Table Palissade",
    description: "Acier galvanise.",
    designer: "R. & E. Bouroullec",
    cover_url: null,
    category_ids: ["c1"],
  },
  // L'API rend les variantes de la moins chere a la plus chere.
  variants: [
    {
      furniture_id: "v1",
      variant_label: "Anthracite",
      gtin: "5710441202769",
      cached_min_price: 614.5,
      attributes: {},
      images: [],
      weight_kg: 20,
    },
    {
      furniture_id: "v2",
      variant_label: "Olive",
      gtin: null,
      cached_min_price: 700,
      attributes: {},
      images: [],
      weight_kg: 20,
    },
  ],
};

const OFFER = {
  offer_id: "o1",
  external_title: "Table Palissade",
  price: 614.5,
  shipping_cost: null,
  total_price: null,
  availability: "in_stock",
  last_seen_at: new Date().toISOString(),
  partner: { name: "Connox" },
};

/** Monte la fiche sur `url` ; scene IA et avis remplaces (testes ailleurs). */
async function mount(url) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/produit/:productId", component: ProductView },
      { path: "/produits", component: { template: "<p>liste</p>" } },
    ],
  });
  router.push(url);
  await router.isReady();
  render(ProductView, {
    global: {
      plugins: [router, createPinia()],
      stubs: {
        AppHeader: true,
        AppFooter: true,
        AiScenePanel: true,
        ProductReviews: true,
        SimilarProducts: true,
      },
    },
  });
  return router;
}

beforeEach(() => {
  vi.clearAllMocks();
  productsApi.getProduct.mockResolvedValue(PRODUCT);
  productsApi.getPriceHistory.mockResolvedValue({ series: [] });
  productsApi.listProducts.mockResolvedValue({ items: [] });
  getFurnitureOffers.mockResolvedValue([OFFER]);
});

describe("fiche produit v2", () => {
  it("affiche la variante la moins chere par defaut", async () => {
    await mount("/produit/p1");
    expect(await screen.findByRole("heading", { level: 1, name: "Table Palissade" })).toBeTruthy();
    await waitFor(() => expect(getFurnitureOffers).toHaveBeenCalledWith("v1"));
    expect(productsApi.getPriceHistory).toHaveBeenCalledWith("v1");
    const select = screen.getByRole("combobox", { name: "Variante" });
    expect(select.value).toBe("v1");
    expect(screen.getByRole("option", { name: /^Olive · dès 700,00\s€$/ })).toBeTruthy();
  });

  it("respecte ?variante=", async () => {
    await mount("/produit/p1?variante=v2");
    await waitFor(() => expect(getFurnitureOffers).toHaveBeenCalledWith("v2"));
    expect(getFurnitureOffers).not.toHaveBeenCalledWith("v1");
  });

  it("changer de variante met l'URL a jour et recharge les offres", async () => {
    const router = await mount("/produit/p1");
    await fireEvent.update(await screen.findByRole("combobox", { name: "Variante" }), "v2");
    await waitFor(() => expect(getFurnitureOffers).toHaveBeenLastCalledWith("v2"));
    expect(router.currentRoute.value.query.variante).toBe("v2");
  });

  it("variante sans offre : encadre dedie, le reste de la fiche s'affiche", async () => {
    getFurnitureOffers.mockResolvedValue([]);
    await mount("/produit/p1");
    expect(await screen.findByText("Plus d’offre pour le moment")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Informations produit" })).toBeTruthy();
  });

  it("produit inconnu : message et lien vers la liste", async () => {
    productsApi.getProduct.mockRejectedValue(new Error("Produit introuvable"));
    await mount("/produit/zz");
    expect(await screen.findByText("Produit introuvable")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Voir tous les produits/ }).getAttribute("href")).toBe(
      "/produits"
    );
  });
});
