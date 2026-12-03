import { supabase } from "../supabase.js";

export const priceHistoryRepository = {
  /**
   * Prix observes des offres actives d'un meuble depuis `since`, du plus ancien au plus recent.
   * @param {string} furnitureId
   * @param {Date} since
   * @returns {Promise<{ observed_at: string, price: number, partner_name: string }[]>}
   */
  async findForFurniture(furnitureId, since) {
    const { data, error } = await supabase
      .from("price_history")
      .select("observed_at, price, offer!inner(furniture_id, status, partner(name))")
      .eq("offer.furniture_id", furnitureId)
      .eq("offer.status", "active")
      .gte("observed_at", since.toISOString())
      .order("observed_at", { ascending: true });
    if (error) throw error;
    return data.map(({ observed_at, price, offer }) => ({
      observed_at,
      price,
      partner_name: offer.partner?.name ?? "",
    }));
  },
};
