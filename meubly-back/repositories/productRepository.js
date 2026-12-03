import { supabase } from "../supabase.js";

const SORTS = {
  price_asc: { column: "min_price", ascending: true },
  price_desc: { column: "min_price", ascending: false },
  gap_desc: { column: "best_gap", ascending: false },
  newest: { column: "created_at", ascending: false },
};

const VARIANT_COLUMNS = [
  "furniture_id, variant_label, gtin, cover_url, attributes",
  "size_width, size_height, size_depth, weight_kg, cached_min_price, cached_nb_offers",
  "furniture_image(url, position)",
].join(", ");

/** Echappe les jokers de ILIKE pour chercher le texte tel quel. */
const literal = (text) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

export const productRepository = {
  /**
   * Page de produits de la vue product_summary (produits a offre active seulement).
   * @param {{ q?: string, category?: string, brand?: string, minPrice?: number, maxPrice?: number,
   *   multi?: boolean, sort: keyof SORTS, page: number, pageSize: number }} filters
   * @returns {Promise<{ items: object[], total: number }>}
   */
  async search({ q, category, brand, minPrice, maxPrice, multi, sort, page, pageSize }) {
    let query = supabase.from("product_summary").select("*", { count: "exact" });
    if (q) query = query.ilike("title", `%${literal(q)}%`);
    if (category) query = query.contains("category_ids", [category]);
    if (brand) query = query.ilike("brand", literal(brand));
    if (minPrice !== undefined) query = query.gte("min_price", minPrice);
    if (maxPrice !== undefined) query = query.lte("min_price", maxPrice);
    if (multi) query = query.gte("nb_partners", 2);

    const { column, ascending } = SORTS[sort];
    const from = (page - 1) * pageSize;
    const { data, error, count } = await query
      .order(column, { ascending, nullsFirst: false })
      .order("product_id") // ordre stable d'une page a l'autre
      .range(from, from + pageSize - 1);
    if (error) throw error;
    return { items: data, total: count ?? 0 };
  },

  /**
   * Produit et ses variantes (la moins chere d'abord, sans offre en dernier), null s'il est inconnu.
   * @param {string} id
   */
  async findById(id) {
    const { data: product, error } = await supabase
      .from("product")
      .select("product_id, brand, title, description, designer, cover_url")
      .eq("product_id", id)
      .maybeSingle();
    if (error) throw error;
    if (!product) return null;

    const { data: variants, error: variantError } = await supabase
      .from("furniture")
      .select(VARIANT_COLUMNS)
      .eq("product_id", id)
      .order("cached_min_price", { ascending: true, nullsFirst: false })
      .order("position", { referencedTable: "furniture_image", ascending: true });
    if (variantError) throw variantError;

    // Categories deja agregees par la vue ; absente si le produit n'a plus d'offre active.
    const { data: summary, error: summaryError } = await supabase
      .from("product_summary")
      .select("category_ids")
      .eq("product_id", id)
      .maybeSingle();
    if (summaryError) throw summaryError;

    return {
      product: { ...product, category_ids: summary?.category_ids ?? [] },
      variants: variants.map(({ furniture_image: images, ...variant }) => ({
        ...variant,
        images: images.map((image) => image.url),
      })),
    };
  },
};
