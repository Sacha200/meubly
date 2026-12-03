import { ingestionRepository as repo } from "../repositories/ingestionRepository.js";
import { httpError } from "../utils/httpError.js";

const ALREADY_DECIDED = "Rapprochement deja decide";

/** Candidat en attente, sinon 404 (inconnu) ou 409 (deja decide). */
async function pendingCandidate(id) {
  const candidate = await repo.findCandidate(id);
  if (!candidate) throw httpError(404, "Rapprochement introuvable");
  if (candidate.status !== "pending") throw httpError(409, ALREADY_DECIDED);
  return candidate;
}

export const ingestionAdminService = {
  listRuns: (limit) => repo.listRuns(limit),

  async summary() {
    const [partners, uncategorized_count] = await Promise.all([
      repo.partnerSummaries(),
      repo.uncategorizedCount(),
    ]);
    return { partners, uncategorized_count };
  },

  listCandidates: (status) => repo.listCandidates(status),

  /**
   * Rattache la fiche marchande au meuble propose et cree son offre depuis le dernier article lu.
   * L'offre garde la date de derniere lecture de la fiche : la peremption reste juste.
   */
  async accept(id, adminId) {
    const candidate = await pendingCandidate(id);
    if (!(await repo.decideCandidate(id, "accepted", adminId))) {
      throw httpError(409, ALREADY_DECIDED);
    }
    const { partner_product_id, partner_id, raw_payload, last_seen_at } = candidate.partner_product;
    await repo.linkPartnerProduct(partner_product_id, candidate.furniture_id);
    await repo.upsertOffer(candidate.furniture_id, partner_id, raw_payload, new Date(last_seen_at));
    await repo.rejectOtherCandidates(partner_product_id, id, adminId);
  },

  async reject(id, adminId) {
    await pendingCandidate(id);
    if (!(await repo.decideCandidate(id, "rejected", adminId))) {
      throw httpError(409, ALREADY_DECIDED);
    }
  },
};
