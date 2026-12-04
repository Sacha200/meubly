import API_BASE from "./apiBase";

// Catalogue phase 3 : produits, variantes, historique de prix, clic sortant.

async function getJson(url) {
  const response = await fetch(url);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || body.errors?.[0]?.msg || `Erreur HTTP: ${response.status}`);
  }
  return body;
}

/**
 * Liste paginee ; parametres aux noms de l'API (q, category, brand, min_price, max_price, multi,
 * sort, page, page_size). Les valeurs vides ne sont pas envoyees.
 * @returns {Promise<{ items: object[], total: number, page: number, page_size: number }>}
 */
export function listProducts(params = {}) {
  const query = new URLSearchParams(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  );
  const suffix = query.toString() ? `?${query}` : "";
  return getJson(`${API_BASE}/products${suffix}`);
}

export const getProduct = (id) => getJson(`${API_BASE}/products/${id}`);

export const getPriceHistory = (furnitureId) =>
  getJson(`${API_BASE}/furnitures/${furnitureId}/price-history`);

/** Adresse du clic sortant : le back compte le clic puis redirige vers le marchand. */
export const outUrl = (offerId) => `${API_BASE}/out/${offerId}`;

/** Lien de route vers la fiche produit, ouverte sur la variante `furniture_id` du meuble. */
export const productLink = ({ product_id, furniture_id }) => ({
  name: "Product",
  params: { productId: product_id },
  query: { variante: furniture_id },
});
