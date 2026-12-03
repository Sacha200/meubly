import { supabase } from "../supabase.js";

export const clickOutRepository = {
  /**
   * Enregistre un clic vers un marchand ; ni IP ni agent, l'utilisateur seulement s'il est connecte.
   * @param {{ offerId: string, userId: string | null }} click
   */
  async insert({ offerId, userId }) {
    const { error } = await supabase
      .from("click_out")
      .insert({ offer_id: offerId, user_id: userId });
    if (error) throw error;
  },
};
