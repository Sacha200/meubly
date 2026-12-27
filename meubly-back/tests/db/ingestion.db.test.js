import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { adminClient } from "./helpers.js";
import { ingestionRepository as repo } from "../../repositories/ingestionRepository.js";
import { runPartner } from "../../ingestion/run.js";
import { BlockedError } from "../../ingestion/politeFetch.js";

const admin = adminClient();
const BRAND = `IngestTest${Date.now()}`;
const DAY = 24 * 60 * 60 * 1000;
const partnerIds = [];

/** EAN-13 valide au hasard (prefixe 200, reserve a l'usage interne). */
function ean() {
  const body = "200" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
  const sum = [...body].reduce((acc, digit, i) => acc + Number(digit) * (i % 2 ? 3 : 1), 0);
  return body + ((10 - (sum % 10)) % 10);
}

let counter = 0;
/** Article au format ScrapedItem ; chaque appel a son propre externalId. */
function item(fields = {}) {
  counter += 1;
  return {
    externalId: `v${counter}`,
    pageId: `p${counter}`,
    pageUpdatedAt: "2026-11-20T10:00:00Z",
    url: `https://shop.test/v${counter}`,
    brand: BRAND,
    productTitle: `Chaise Test ${counter}`,
    variantLabel: "",
    gtin: null,
    manufacturerRef: null,
    price: 100,
    availability: "in_stock",
    images: [],
    description: null,
    attributes: {},
    weightKg: null,
    categoryHint: null,
    ...fields,
  };
}

/** Adaptateur factice : rend les articles donnes, puis leve `failWith` s'il est fourni. */
const fakeAdapter = (items, failWith) => ({
  async *listItems() {
    yield* items;
    if (failWith) throw failWith;
  },
});

async function createPartner() {
  const { data, error } = await admin
    .from("partner")
    .insert({ name: `Test ${BRAND} ${partnerIds.length}`, adapter: "shopify" })
    .select()
    .single();
  if (error) throw error;
  partnerIds.push(data.partner_id);
  return data;
}

const run = (partner, items, { failWith, now } = {}) =>
  runPartner({
    partner,
    adapter: fakeAdapter(items, failWith),
    brands: new Set(),
    repo,
    fetchText: async () => "",
    now,
  });

const furnitureOf = async (gtin) =>
  (await admin.from("furniture").select("*").eq("gtin", gtin).single()).data;

const offersOf = async (partnerId) =>
  (await admin.from("offer").select("*").eq("partner_id", partnerId)).data;

describe("collecte (base locale)", () => {
  let shopA;
  let shopB;

  beforeEach(async () => {
    shopA = await createPartner();
    shopB = await createPartner();
  });

  afterAll(async () => {
    // ingestion_run n'a pas de cascade ; partner_product et offer partent avec le partenaire
    await admin.from("ingestion_run").delete().in("partner_id", partnerIds);
    await admin.from("partner").delete().in("partner_id", partnerIds);
    await admin.from("furniture").delete().eq("brand", BRAND);
    await admin.from("product").delete().eq("brand", BRAND);
  });

  it("rassemble deux marchands sur un meme EAN", async () => {
    const gtin = ean();
    await run(shopA, [item({ gtin, price: 120 })]);
    await run(shopB, [item({ gtin, price: 95 })]);

    const { data: rows } = await admin.from("furniture").select("*").eq("gtin", gtin);
    expect(rows).toHaveLength(1);
    expect(rows[0].product_id).not.toBeNull();
    expect(rows[0].cached_nb_offers).toBe(2);
    expect(Number(rows[0].cached_min_price)).toBe(95);
    const offers = [...(await offersOf(shopA.partner_id)), ...(await offersOf(shopB.partner_id))];
    expect(offers.map((offer) => offer.status)).toEqual(["active", "active"]);
  });

  it("range deux variantes d'une meme page sous un meme produit", async () => {
    const [red, blue] = [ean(), ean()];
    await run(shopA, [
      item({ gtin: red, pageId: "page-v", variantLabel: "Rouge" }),
      item({ gtin: blue, pageId: "page-v", variantLabel: "Bleu" }),
    ]);

    const a = await furnitureOf(red);
    const b = await furnitureOf(blue);
    expect(a.furniture_id).not.toBe(b.furniture_id);
    expect(a.product_id).toBe(b.product_id);
  });

  it("garde un article sans EAN sans creer de meuble", async () => {
    const lone = item({ productTitle: "Objet sans code" });
    await run(shopA, [lone]);

    const { data } = await admin
      .from("partner_product")
      .select("furniture_id")
      .eq("partner_id", shopA.partner_id)
      .eq("external_id", lone.externalId)
      .single();
    expect(data.furniture_id).toBeNull();
    const { count } = await admin
      .from("furniture")
      .select("*", { count: "exact", head: true })
      .eq("title", "Objet sans code");
    expect(count).toBe(0);
  });

  it("propose un rapprochement pour un article sans EAN proche d'un meuble connu", async () => {
    const gtin = ean();
    await run(shopA, [item({ gtin, productTitle: "Fauteuil Lounge Palissade" })]);
    const known = await furnitureOf(gtin);
    const lone = item({ productTitle: "Fauteuil Lounge Palissad" });
    await run(shopB, [lone]);

    const { data } = await admin
      .from("match_candidate")
      .select("furniture_id, status, partner_product!inner(external_id, partner_id)")
      .eq("partner_product.partner_id", shopB.partner_id);
    expect(data).toEqual([
      expect.objectContaining({ furniture_id: known.furniture_id, status: "pending" }),
    ]);
  });

  it("n'ajoute une ligne d'historique que si le prix change", async () => {
    const gtin = ean();
    const listing = item({ gtin, price: 100 });
    await run(shopA, [listing]);
    await run(shopA, [listing]);
    const [offer] = await offersOf(shopA.partner_id);
    const history = async () =>
      (await admin.from("price_history").select("price").eq("offer_id", offer.offer_id)).data;
    expect(await history()).toHaveLength(1);

    await run(shopA, [{ ...listing, price: 80 }]);
    expect(await history()).toHaveLength(2);
  });

  it("ignore un second article du meme marchand sur le meme meuble", async () => {
    const gtin = ean();
    const result = await run(shopA, [item({ gtin }), item({ gtin })]);

    expect(await offersOf(shopA.partner_id)).toHaveLength(1);
    expect(result.errors).toHaveLength(1);
    expect(result.status).toBe("partial");
  });

  it("echoue sans rien perimer quand le marchand bloque", async () => {
    const gtin = ean();
    const fiveDaysAgo = new Date(Date.now() - 5 * DAY);
    await run(shopA, [item({ gtin })], { now: fiveDaysAgo });

    const result = await run(shopA, [item({ gtin: ean() })], {
      failWith: new BlockedError("403"),
    });

    expect(result.status).toBe("failed");
    const { furniture_id } = await furnitureOf(gtin);
    const offers = await offersOf(shopA.partner_id);
    expect(offers.find((offer) => offer.furniture_id === furniture_id).status).toBe("active");
  });

  it("perime les offres qui ne sont plus vues", async () => {
    const [recent, old] = [ean(), ean()];
    await run(shopA, [item({ gtin: recent })], { now: new Date(Date.now() - 5 * DAY) });
    await run(shopA, [item({ gtin: old })], { now: new Date(Date.now() - 15 * DAY) });
    const oldId = (await furnitureOf(old)).furniture_id;
    await admin.from("offer").update({ status: "stale" }).eq("furniture_id", oldId);

    const result = await run(shopA, []);

    expect(result.status).toBe("succeeded");
    const status = Object.fromEntries(
      (await offersOf(shopA.partner_id)).map((offer) => [offer.furniture_id, offer.status])
    );
    expect(status[(await furnitureOf(recent)).furniture_id]).toBe("stale");
    expect(status[oldId]).toBe("removed");
  });

  it("perime toutes les offres reparties sur plusieurs lots", async () => {
    const now = new Date();
    await run(
      shopA,
      Array.from({ length: 5 }, () => item({ gtin: ean() })),
      { now }
    );
    const { error } = await admin
      .from("offer")
      .update({ last_seen_at: new Date(now.getTime() - 5 * DAY).toISOString() })
      .eq("partner_id", shopA.partner_id);
    if (error) throw error;

    await repo.expireOffers(shopA.partner_id, now, { batchSize: 2 });

    expect((await offersOf(shopA.partner_id)).map((offer) => offer.status)).toEqual(
      Array(5).fill("stale")
    );
  });

  it("garde une offre de cinq jours active avec un delai de sept jours", async () => {
    const now = new Date();
    await run(shopA, [item({ gtin: ean() })], { now: new Date(now.getTime() - 5 * DAY) });

    await repo.expireOffers(shopA.partner_id, now, { staleAfterDays: 7 });
    expect((await offersOf(shopA.partner_id)).map((offer) => offer.status)).toEqual(["active"]);

    await repo.expireOffers(shopA.partner_id, now);
    expect((await offersOf(shopA.partner_id)).map((offer) => offer.status)).toEqual(["stale"]);
  });

  it("donne la date de derniere lecture de chaque page, meme sans date de modification", async () => {
    const page = item({ pageId: "/fiche-nn/", pageUpdatedAt: null, gtin: ean() });
    await run(shopA, [page]);

    const known = (await repo.knownPages(shopA.partner_id)).get("/fiche-nn/");
    expect(known.updatedAt).toBeNull();
    expect(Date.now() - new Date(known.lastSeenAt).getTime()).toBeLessThan(60_000);
    expect(known.gtins[page.externalId]).toBe(page.gtin);
  });

  it("enregistre chaque execution avec ses compteurs", async () => {
    const gtin = ean();
    await run(shopA, [item({ gtin }), item()]);
    await run(shopB, [item({ gtin })]);

    const { data } = await admin
      .from("ingestion_run")
      .select("partner_id, status, finished_at, seen_count, created_count, updated_count")
      .in("partner_id", [shopA.partner_id, shopB.partner_id])
      .order("ingestion_run_id");
    expect(data).toEqual([
      expect.objectContaining({
        status: "succeeded",
        seen_count: 2,
        created_count: 1,
        updated_count: 0,
      }),
      expect.objectContaining({
        status: "succeeded",
        seen_count: 1,
        created_count: 0,
        updated_count: 1,
      }),
    ]);
    expect(data.every((row) => row.finished_at)).toBe(true);
  });
});
