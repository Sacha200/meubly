import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/vue";
import { createRouter, createMemoryHistory } from "vue-router";

// L'en-tete (remplace par un bouchon) importe quand meme le client Supabase.
vi.mock("../../src/supabase", () => ({
  supabase: { auth: { getSession: vi.fn(), onAuthStateChange: vi.fn() } },
}));
vi.mock("../../src/api/productsApi", () => ({ listProducts: vi.fn() }));
vi.mock("../../src/api/categoryApi", () => ({ listCategories: vi.fn() }));

const { listProducts } = await import("../../src/api/productsApi");
const { listCategories } = await import("../../src/api/categoryApi");
const { default: ProductListView } = await import("../../src/views/ProductListView.vue");

const product = (n) => ({
  product_id: `p${n}`,
  brand: "HAY",
  title: `Chaise ${n}`,
  cover_url: null,
  min_price: 100 + n,
  best_gap: n === 1 ? 30 : 0,
  nb_partners: 2,
  nb_variants: 1,
});

async function renderAt(path) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/produits", component: ProductListView },
      { path: "/produit/:productId", component: { template: "<div />" } },
    ],
  });
  await router.push(path);
  await router.isReady();
  render(ProductListView, {
    global: { plugins: [router], stubs: { AppHeader: true, AppFooter: true } },
  });
  return router;
}

describe("liste des produits", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listCategories.mockResolvedValue([]);
    listProducts.mockResolvedValue({
      items: [product(1), product(2)],
      total: 2,
      page: 1,
      page_size: 24,
    });
  });

  it("affiche une tuile par produit, avec prix, marchands et economie", async () => {
    await renderAt("/produits");
    const links = await screen.findAllByRole("link", { name: /Chaise/ });
    expect(links).toHaveLength(2);
    expect(links[0].getAttribute("href")).toBe("/produit/p1");
    expect(screen.getByText(/jusqu.à −30/)).toBeTruthy();
    expect(screen.getAllByText("2 marchands")).toHaveLength(2);
  });

  it("lit les filtres de l'URL", async () => {
    await renderAt("/produits?q=hay&page=2&sort=price_asc");
    await waitFor(() =>
      expect(listProducts).toHaveBeenCalledWith(
        expect.objectContaining({ q: "hay", page: 2, sort: "price_asc" })
      )
    );
  });

  it("affiche un etat vide", async () => {
    listProducts.mockResolvedValue({ items: [], total: 0, page: 1, page_size: 24 });
    await renderAt("/produits");
    expect(await screen.findByText("Aucun produit ne correspond")).toBeTruthy();
  });

  it("affiche une erreur avec un bouton Reessayer qui relance l'appel", async () => {
    listProducts.mockRejectedValueOnce(new Error("Service indisponible"));
    await renderAt("/produits");
    await fireEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
    expect(await screen.findAllByRole("link", { name: /Chaise/ })).toHaveLength(2);
    expect(listProducts).toHaveBeenCalledTimes(2);
  });

  it("changer le tri met a jour l'URL et repart de la page 1", async () => {
    const router = await renderAt("/produits?page=3");
    await screen.findAllByRole("link", { name: /Chaise/ });
    await fireEvent.update(screen.getByLabelText("Trier"), "price_desc");
    await waitFor(() =>
      expect(router.currentRoute.value.query).toMatchObject({ sort: "price_desc" })
    );
    expect(router.currentRoute.value.query.page).toBeUndefined();
    await waitFor(() =>
      expect(listProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({ sort: "price_desc", page: 1 })
      )
    );
  });

  it("desactive Suivant sur la derniere page", async () => {
    listProducts.mockResolvedValue({ items: [product(1)], total: 25, page: 2, page_size: 24 });
    await renderAt("/produits?page=2");
    await screen.findAllByRole("link", { name: /Chaise/ });
    expect(screen.getByRole("button", { name: "Suivant" }).disabled).toBe(true);
    expect(screen.getByRole("button", { name: "Précédent" }).disabled).toBe(false);
  });
});
