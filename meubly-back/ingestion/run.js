// Une execution de collecte pour un marchand : lire, rapprocher, ecrire, perimer (spec 6.4).
import { categoryLabelFor } from "./categoryMap.js";
import { decide } from "./match.js";

const MAX_FAILURE_RATE = 0.2;

/**
 * @param {{
 *   partner: { partner_id: string, adapter_config: object },
 *   adapter: import("./adapters/index.js").Adapter,
 *   brands: Set<string>,
 *   repo: typeof import("../repositories/ingestionRepository.js").ingestionRepository,
 *   fetchText: (url: string) => Promise<string>,
 *   now?: Date,
 * }} options
 * @returns {Promise<{ status: "succeeded"|"partial"|"failed", seen: number, created: number,
 *   updated: number, errors: { externalId: string|null, message: string }[] }>}
 */
export async function runPartner({ partner, adapter, brands, repo, fetchText, now = new Date() }) {
  const partnerId = partner.partner_id;
  const result = { seen: 0, created: 0, updated: 0, errors: [] };
  const offered = new Set(); // meubles qui ont deja recu une offre de ce marchand pendant l'execution
  let failures = 0;
  let status;

  const note = (item, message) => result.errors.push({ externalId: item.externalId, message });

  async function ingest(item) {
    let decision = await decide(item, {
      furnitureByGtin: repo.furnitureByGtin,
      similar: repo.findSimilar,
    });
    if (decision.action === "candidate" || decision.action === "skip") {
      // Sans EAN : un rattachement deja decide par un admin vaut decision.
      const linked = await repo.linkedFurniture(partnerId, item.externalId);
      if (linked) decision = { action: "attach", furnitureId: linked };
    }
    let furnitureId = null;
    if (decision.action === "attach") {
      furnitureId = decision.furnitureId;
      await repo.fillEmptyFields(furnitureId, item);
    } else if (decision.action === "create") {
      const [productId, other] = await repo.productIdsForPage(partnerId, item.pageId);
      if (other) note(item, `page ${item.pageId} rattachee a plusieurs produits`);
      furnitureId = await repo.createFurniture(
        item,
        productId ?? (await repo.createProduct(item)),
        categoryLabelFor(item)
      );
      result.created += 1;
    }
    const partnerProductId = await repo.upsertPartnerProduct(partnerId, item, furnitureId);
    if (decision.action === "candidate") {
      await repo.addCandidates(partnerProductId, decision.candidates);
    }
    if (!furnitureId) return;
    if (offered.has(furnitureId)) return note(item, "deuxieme article pour le meme meuble, ignore");
    offered.add(furnitureId);
    await repo.upsertOffer(furnitureId, partnerId, item, now);
    if (decision.action === "attach") result.updated += 1;
  }

  const runId = await repo.startRun(partnerId);
  try {
    const ctx = {
      config: partner.adapter_config,
      fetchText,
      knownPages: await repo.knownPages(partnerId),
    };
    for await (const item of adapter.listItems(ctx, brands)) {
      result.seen += 1;
      try {
        await ingest(item);
      } catch (error) {
        failures += 1;
        note(item, error.message);
      }
    }
    if (failures > result.seen * MAX_FAILURE_RATE) status = "failed";
    else status = result.errors.length ? "partial" : "succeeded";
    // Une lecture bloquee ou trop d'erreurs par article empechent la peremption.
    if (status !== "failed") {
      await repo.expireOffers(partnerId, now, { staleAfterDays: adapter.staleAfterDays ?? 3 });
    }
  } catch (error) {
    result.errors.push({ externalId: null, message: error.message });
    status = "failed";
  } finally {
    await repo.finishRun(runId, { status, ...result });
  }
  return { status, ...result };
}
