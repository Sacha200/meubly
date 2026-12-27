// Ecritures de la collecte (phase 3, tache 4) : seul module de l'ingestion a parler a Supabase.
import { supabase } from "../supabase.js";

const DAY = 24 * 60 * 60 * 1000;
const PAGE = 1000; // nombre de lignes maximal rendu par PostgREST en une requete

/** supabase-js ne leve pas sur erreur : on leve ici, une seule fois. */
function must({ data, error }) {
  if (error) throw error;
  return data;
}

const daysBefore = (now, days) => new Date(now.getTime() - days * DAY).toISOString();

export const ingestionRepository = {
  /** Partenaires actifs qui ont un adaptateur de collecte. */
  async listActiveAdapterPartners() {
    return must(
      await supabase
        .from("partner")
        .select("partner_id, name, adapter, adapter_config")
        .eq("is_active", true)
        .not("adapter", "is", null)
    );
  },

  /** @returns {Promise<number>} ingestion_run_id */
  async startRun(partnerId) {
    const run = must(
      await supabase
        .from("ingestion_run")
        .insert({ partner_id: partnerId })
        .select("ingestion_run_id")
        .single()
    );
    return run.ingestion_run_id;
  },

  /** Clot l'execution ; seules les 50 premieres erreurs sont gardees, le compteur reste exact. */
  async finishRun(runId, { status, seen, created, updated, errors }) {
    must(
      await supabase
        .from("ingestion_run")
        .update({
          status,
          finished_at: new Date().toISOString(),
          seen_count: seen,
          created_count: created,
          updated_count: updated,
          error_count: errors.length,
          errors: errors.slice(0, 50),
        })
        .eq("ingestion_run_id", runId)
    );
  },

  /**
   * Enregistre la fiche marchande. Un furnitureId null ne remplace pas un rattachement existant
   * (par exemple decide par un admin) : la colonne n'est alors pas envoyee.
   * @returns {Promise<string>} partner_product_id
   */
  async upsertPartnerProduct(partnerId, item, furnitureId) {
    const row = {
      partner_id: partnerId,
      external_id: item.externalId,
      external_url: item.url,
      external_title: item.productTitle,
      raw_payload: { ...item, description: undefined, images: undefined }, // undefined : cle omise en JSON
      last_seen_at: new Date().toISOString(),
      ...(furnitureId && { furniture_id: furnitureId }),
    };
    const saved = must(
      await supabase
        .from("partner_product")
        .upsert(row, { onConflict: "partner_id,external_id" })
        .select("partner_product_id")
        .single()
    );
    return saved.partner_product_id;
  },

  /** Meuble auquel un admin a deja rattache cette fiche marchande, null sinon. */
  async linkedFurniture(partnerId, externalId) {
    const row = must(
      await supabase
        .from("partner_product")
        .select("furniture_id")
        .eq("partner_id", partnerId)
        .eq("external_id", externalId)
        .maybeSingle()
    );
    return row?.furniture_id ?? null;
  },

  async furnitureByGtin(gtin) {
    return must(
      await supabase
        .from("furniture")
        .select("furniture_id, product_id")
        .eq("gtin", gtin)
        .maybeSingle()
    );
  },

  async findSimilar(brand, title) {
    return must(await supabase.rpc("find_similar_furniture", { p_brand: brand, p_title: title }));
  },

  /** @returns {Promise<string>} product_id */
  async createProduct(item) {
    const product = must(
      await supabase
        .from("product")
        .insert({
          brand: item.brand,
          title: item.productTitle,
          description: item.description,
          cover_url: item.images[0] ?? null,
        })
        .select("product_id")
        .single()
    );
    return product.product_id;
  },

  /** Cree la variante, ses images et sa categorie racine. @returns {Promise<string>} furniture_id */
  async createFurniture(item, productId, categoryLabel) {
    const furniture = must(
      await supabase
        .from("furniture")
        .insert({
          title: item.variantLabel
            ? `${item.productTitle} - ${item.variantLabel}`
            : item.productTitle,
          description: item.description,
          cover_url: item.images[0] ?? null,
          brand: item.brand,
          gtin: item.gtin,
          manufacturer_ref: item.manufacturerRef,
          weight_kg: item.weightKg,
          attributes: item.attributes,
          product_id: productId,
          variant_label: item.variantLabel || null,
        })
        .select("furniture_id")
        .single()
    );
    const id = furniture.furniture_id;
    if (item.images.length) {
      const images = item.images.map((url, position) => ({
        furniture_id: id,
        url,
        position,
        is_cover: position === 0,
        source: "ingestion",
      }));
      must(await supabase.from("furniture_image").insert(images));
    }
    const category = must(
      await supabase
        .from("category")
        .select("category_id")
        .eq("label", categoryLabel)
        .is("parent_id", null)
        .single()
    );
    must(
      await supabase
        .from("furniture_category")
        .insert({ furniture_id: id, category_id: category.category_id })
    );
    return id;
  },

  /** Complete les colonnes vides d'un meuble existant, sans jamais ecraser une valeur. */
  async fillEmptyFields(furnitureId, item) {
    const current = must(
      await supabase
        .from("furniture")
        .select("description, cover_url, brand, manufacturer_ref, weight_kg")
        .eq("furniture_id", furnitureId)
        .single()
    );
    const incoming = {
      description: item.description,
      cover_url: item.images[0] ?? null,
      brand: item.brand,
      manufacturer_ref: item.manufacturerRef,
      weight_kg: item.weightKg,
    };
    const patch = Object.fromEntries(
      Object.entries(incoming).filter(([key, value]) => value && !current[key])
    );
    if (Object.keys(patch).length) {
      must(await supabase.from("furniture").update(patch).eq("furniture_id", furnitureId));
    }
  },

  /**
   * Produits des variantes deja rattachees pour cette page chez ce marchand, plus ancienne d'abord.
   * @returns {Promise<string[]>} product_id distincts
   */
  async productIdsForPage(partnerId, pageId) {
    const rows = must(
      await supabase
        .from("partner_product")
        .select("furniture(product_id)")
        .eq("partner_id", partnerId)
        .eq("raw_payload->>pageId", pageId)
        .not("furniture_id", "is", null)
        .order("created_at")
    );
    return [...new Set(rows.map((row) => row.furniture?.product_id).filter(Boolean))];
  },

  /** Offre neuve vendue par le marchand lui-meme ; la livraison reste inconnue. */
  async upsertOffer(furnitureId, partnerId, item, now) {
    must(
      await supabase.from("offer").upsert(
        {
          furniture_id: furnitureId,
          partner_id: partnerId,
          seller_name: null,
          condition: "new",
          url_website: item.url,
          external_title: item.productTitle,
          price: item.price,
          availability: item.availability,
          status: "active",
          last_seen_at: now.toISOString(),
        },
        { onConflict: "furniture_id,partner_id,seller_name,condition" }
      )
    );
  },

  /** Ajoute les rapprochements proposes ; un candidat deja connu (meme refuse) reste tel quel. */
  async addCandidates(partnerProductId, candidates) {
    const rows = candidates.map(({ furniture_id, score }) => ({
      partner_product_id: partnerProductId,
      furniture_id,
      score,
      reason: "titre proche, meme marque",
    }));
    must(
      await supabase
        .from("match_candidate")
        .upsert(rows, { onConflict: "partner_product_id,furniture_id", ignoreDuplicates: true })
    );
  },

  /**
   * Perime les offres par lots : le trigger de cache se declenche sur chaque ligne,
   * et une mise a jour globale depasse le statement_timeout de 8 s de PostgREST.
   */
  async expireOffers(partnerId, now, { staleAfterDays = 3, batchSize = 200 } = {}) {
    async function transition(from, to, days) {
      const cutoff = daysBefore(now, days);
      const matching = (query) =>
        query.eq("partner_id", partnerId).eq("status", from).lt("last_seen_at", cutoff);

      // Curseur sur offer_id : chaque lot avance, meme si une mise a jour ne change rien.
      let after = null;
      while (true) {
        let select = matching(supabase.from("offer").select("offer_id"));
        if (after) select = select.gt("offer_id", after);
        const rows = must(await select.order("offer_id").limit(batchSize));
        if (rows.length === 0) break;

        const ids = rows.map(({ offer_id }) => offer_id);
        must(await matching(supabase.from("offer").update({ status: to })).in("offer_id", ids));
        if (rows.length < batchSize) break;
        after = ids.at(-1);
      }
    }

    await transition("stale", "removed", 14);
    await transition("active", "stale", staleAfterDays);
  },

  /**
   * Pages deja lues chez ce marchand : l'adaptateur saute celles qui n'ont pas change (updatedAt)
   * ou relit d'abord les plus anciennes (lastSeenAt).
   * @returns {Promise<Map<string, { updatedAt: string|null, lastSeenAt: string, gtins: Record<string, string|null> }>>}
   */
  async knownPages(partnerId) {
    const pages = new Map();
    for (let from = 0; ; from += PAGE) {
      const rows = must(
        await supabase
          .from("partner_product")
          .select("raw_payload, last_seen_at")
          .eq("partner_id", partnerId)
          .order("partner_product_id")
          .range(from, from + PAGE - 1)
      );
      for (const { raw_payload: item, last_seen_at: lastSeenAt } of rows) {
        if (!item?.pageId) continue;
        const page = pages.get(item.pageId) ?? {
          updatedAt: item.pageUpdatedAt ?? null,
          lastSeenAt,
          gtins: {},
        };
        if (lastSeenAt > page.lastSeenAt) page.lastSeenAt = lastSeenAt;
        page.gtins[item.externalId] = item.gtin;
        pages.set(item.pageId, page);
      }
      if (rows.length < PAGE) return pages;
    }
  },

  // --- Supervision admin (tache 8) ---

  /** Dernieres executions, plus recentes d'abord. */
  async listRuns(limit) {
    const rows = must(
      await supabase
        .from("ingestion_run")
        .select(
          "ingestion_run_id, status, started_at, finished_at, seen_count, created_count, updated_count, error_count, errors, partner(name)"
        )
        .order("started_at", { ascending: false })
        .limit(limit)
    );
    return rows.map(({ partner, ...run }) => ({ ...run, partner_name: partner?.name ?? null }));
  },

  /** Partenaires a adaptateur, avec leur derniere execution et leurs offres actives / perimees. */
  async partnerSummaries() {
    const partners = must(
      await supabase
        .from("partner")
        .select("partner_id, name, is_active")
        .not("adapter", "is", null)
        .order("name")
    );
    const countOffers = async (partnerId, status) => {
      const { count, error } = await supabase
        .from("offer")
        .select("offer_id", { count: "exact", head: true })
        .eq("partner_id", partnerId)
        .eq("status", status);
      if (error) throw error;
      return count ?? 0;
    };
    return Promise.all(
      partners.map(async ({ partner_id, name, is_active }) => {
        const [lastRun] = must(
          await supabase
            .from("ingestion_run")
            .select("status, started_at")
            .eq("partner_id", partner_id)
            .order("started_at", { ascending: false })
            .limit(1)
        );
        return {
          partner_id,
          partner_name: name,
          is_active,
          last_run_status: lastRun?.status ?? null,
          last_run_at: lastRun?.started_at ?? null,
          active_offers: await countOffers(partner_id, "active"),
          stale_offers: await countOffers(partner_id, "stale"),
        };
      })
    );
  },

  /** Meubles ranges dans la categorie racine "Autres" (a reclasser). */
  async uncategorizedCount() {
    const { count, error } = await supabase
      .from("furniture_category")
      .select("furniture_id, category!inner(label, parent_id)", { count: "exact", head: true })
      .eq("category.label", "Autres")
      .is("category.parent_id", null);
    if (error) throw error;
    return count ?? 0;
  },

  /** Rapprochements d'un statut, meilleur score d'abord (1000 au plus ; l'ecran les regroupe par fiche). */
  async listCandidates(status) {
    const rows = must(
      await supabase
        .from("match_candidate")
        .select(
          "match_candidate_id, score, reason, furniture(furniture_id, title, cover_url), partner_product(partner_product_id, external_title, external_url, raw_payload, partner(name))"
        )
        .eq("status", status)
        .order("score", { ascending: false })
        .limit(1000)
    );
    return rows.map(({ match_candidate_id, score, reason, furniture, partner_product: pp }) => ({
      match_candidate_id,
      score: Number(score),
      reason,
      partner_product_id: pp?.partner_product_id ?? null,
      partner_name: pp?.partner?.name ?? null,
      external_title: pp?.external_title ?? null,
      variant_label: pp?.raw_payload?.variantLabel || null,
      external_url: pp?.external_url ?? null,
      price: pp?.raw_payload?.price ?? null,
      furniture_id: furniture?.furniture_id ?? null,
      furniture_title: furniture?.title ?? null,
      furniture_cover_url: furniture?.cover_url ?? null,
    }));
  },

  /** Candidat et sa fiche marchande, null s'il est inconnu. */
  async findCandidate(id) {
    return must(
      await supabase
        .from("match_candidate")
        .select(
          "match_candidate_id, status, furniture_id, partner_product(partner_product_id, partner_id, raw_payload, last_seen_at)"
        )
        .eq("match_candidate_id", id)
        .maybeSingle()
    );
  },

  /**
   * Decide un candidat encore en attente. Conditionne sur `pending` : de deux decisions
   * simultanees, une seule l'emporte. @returns {Promise<boolean>} true si la decision est prise
   */
  async decideCandidate(id, status, adminId) {
    const rows = must(
      await supabase
        .from("match_candidate")
        .update({ status, decided_by: adminId, decided_at: new Date().toISOString() })
        .eq("match_candidate_id", id)
        .eq("status", "pending")
        .select("match_candidate_id")
    );
    return rows.length === 1;
  },

  /** Refuse les autres candidats en attente de la meme fiche marchande. */
  async rejectOtherCandidates(partnerProductId, keptId, adminId) {
    must(
      await supabase
        .from("match_candidate")
        .update({ status: "rejected", decided_by: adminId, decided_at: new Date().toISOString() })
        .eq("partner_product_id", partnerProductId)
        .eq("status", "pending")
        .neq("match_candidate_id", keptId)
    );
  },

  async linkPartnerProduct(partnerProductId, furnitureId) {
    must(
      await supabase
        .from("partner_product")
        .update({ furniture_id: furnitureId })
        .eq("partner_product_id", partnerProductId)
    );
  },

  /** Les clics de plus de 13 mois sont supprimes. */
  async purgeOldClicks(now) {
    const limit = new Date(now);
    limit.setMonth(limit.getMonth() - 13);
    must(await supabase.from("click_out").delete().lt("clicked_at", limit.toISOString()));
  },
};
