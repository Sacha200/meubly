import { offerRepository } from "../repositories/offerRepository.js";
import { clickOutRepository } from "../repositories/clickOutRepository.js";
import { httpError } from "../utils/httpError.js";

const WEB_URL = /^https?:\/\//i;

export const outService = {
  /**
   * Adresse du marchand pour une offre active, apres avoir compte le clic.
   * Seules les adresses http(s) sortent : pas de redirection vers javascript: ou autre.
   * @param {string} offerId
   * @param {string | null} userId
   * @returns {Promise<string>}
   */
  async resolve(offerId, userId) {
    const offer = await offerRepository.findActiveById(offerId);
    if (!offer || !WEB_URL.test(offer.url_website ?? "")) {
      throw httpError(404, "Offre introuvable");
    }
    try {
      await clickOutRepository.insert({ offerId, userId });
    } catch (error) {
      // Un clic perdu vaut mieux qu'un visiteur bloque : on redirige quand meme.
      console.error("[out] clic non enregistre", error.message);
    }
    return offer.url_website;
  },
};
