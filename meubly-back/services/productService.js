import { productRepository } from "../repositories/productRepository.js";
import { priceHistoryRepository } from "../repositories/priceHistoryRepository.js";
import { httpError } from "../utils/httpError.js";

const HISTORY_DAYS = 365;

/** Nombre ou undefined pour un parametre de requete absent. */
const numberOrUndefined = (value) =>
  value === undefined || value === "" ? undefined : Number(value);

export const productService = {
  /**
   * Liste paginee ; les parametres ont deja ete valides par la route.
   * @param {Record<string, string | undefined>} query
   */
  async list(query) {
    const page = numberOrUndefined(query.page) ?? 1;
    const pageSize = numberOrUndefined(query.page_size) ?? 24;
    const { items, total } = await productRepository.search({
      q: query.q?.trim() || undefined,
      category: query.category,
      brand: query.brand?.trim() || undefined,
      minPrice: numberOrUndefined(query.min_price),
      maxPrice: numberOrUndefined(query.max_price),
      multi: query.multi === "true",
      sort: query.sort ?? "gap_desc",
      page,
      pageSize,
    });
    return { items, total, page, page_size: pageSize };
  },

  async getById(id) {
    const found = await productRepository.findById(id);
    if (!found) throw httpError(404, "Produit introuvable");
    return found;
  },

  /** Une serie de points par marchand, sur les 365 derniers jours. */
  async priceHistory(furnitureId) {
    const since = new Date(Date.now() - HISTORY_DAYS * 24 * 3600 * 1000);
    const rows = await priceHistoryRepository.findForFurniture(furnitureId, since);
    const series = new Map();
    for (const { partner_name, observed_at, price } of rows) {
      if (!series.has(partner_name)) series.set(partner_name, []);
      series.get(partner_name).push({ observed_at, price });
    }
    return { series: [...series].map(([partner_name, points]) => ({ partner_name, points })) };
  },
};
