import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { adapters } from "../../../ingestion/adapters/index.js";
import { nordicnest } from "../../../ingestion/adapters/nordicnest.js";
import { HttpError } from "../../../ingestion/politeFetch.js";

const BASE = "https://www.nordicnest.fr";
const INDEX = "/api/sitemap/fr-fr/sitemapindex.xml";
const CHECK_30 = `${BASE}/marques-de-design/hay/serviette-check-30x30-cm/`;
const CHECK_50 = `${BASE}/marques-de-design/hay/serviette-check-50x90-cm/`;
const fixture = (name) =>
  readFileSync(new URL(`../../fixtures/ingestion/nordicnest/${name}`, import.meta.url), "utf8");
const ROUTES = {
  [BASE + INDEX]: "sitemapindex.xml",
  [`${BASE}/api/sitemap/fr-FR/0/sitemap.xml`]: "sitemap-0.xml",
  [CHECK_30]: "product-hay.html",
  [CHECK_50]: "product-hay.html",
};

/** Contexte dont le reseau sert les fixtures ; `override` remplace une reponse (texte ou erreur). */
function makeCtx({ config = {}, override = {}, knownPages } = {}) {
  const fetchText = vi.fn(async (url) => {
    if (url in override) {
      if (override[url] instanceof Error) throw override[url];
      return override[url];
    }
    if (!ROUTES[url]) throw new Error(`URL inattendue : ${url}`);
    return fixture(ROUTES[url]);
  });
  return { config: { baseUrl: BASE, sitemapIndex: INDEX, ...config }, fetchText, knownPages };
}

async function collect(ctx, brands) {
  const items = [];
  for await (const item of nordicnest.listItems(ctx, new Set(brands))) items.push(item);
  return items;
}

const pageCalls = (ctx) =>
  ctx.fetchText.mock.calls.map(([url]) => url).filter((url) => url.includes("/marques-de-design/"));

describe("adaptateur nordicnest", () => {
  it("est enregistre sous la cle nordicnest", () => {
    expect(adapters.nordicnest).toBe(nordicnest);
  });

  it("tire les marques des fiches produit, sans designers, rayons ni pages de marque", async () => {
    const brands = await nordicnest.listBrands(makeCtx());
    expect([...brands].sort()).toEqual(["hay", "muuto", "tradition"]);
  });

  it("ne lit que les fiches des marques demandees", async () => {
    const ctx = makeCtx();
    await collect(ctx, ["hay"]);
    expect(pageCalls(ctx)).toEqual([CHECK_30, CHECK_50]);
  });

  it("rend une variante par Product du JSON-LD", async () => {
    const items = await collect(makeCtx({ config: { maxPagesPerRun: 1 } }), ["hay"]);
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({
      externalId: "511776-01",
      pageId: "/marques-de-design/hay/serviette-check-30x30-cm/",
      pageUpdatedAt: null,
      url: `${CHECK_30}?variantId=511776-01`,
      brand: "HAY",
      productTitle: "Serviette Check 30x30 cm",
      variantLabel: "Cappuccino",
      gtin: "5710441358671",
      price: 7.95,
      availability: "unknown",
      categoryHint: "Tapis & textiles > Linges de salles de bains > Serviettes de toilette",
    });
    expect(items[1].availability).toBe("in_stock");
    expect(items[0].images).toHaveLength(2);
    expect(items[0].images.every((src) => !src.includes("?"))).toBe(true);
  });

  it("ne rend rien, sans erreur, pour un JSON-LD absent ou illisible", async () => {
    const override = {
      [CHECK_30]: "<html><body>Rien</body></html>",
      [CHECK_50]: '<script type="application/ld+json">{ pas du json</script>',
    };
    expect(await collect(makeCtx({ override }), ["hay"])).toEqual([]);
  });

  it("lit d'abord les fiches jamais vues, dans la limite de maxPagesPerRun", async () => {
    const knownPages = new Map([
      [new URL(CHECK_30).pathname, { updatedAt: null, lastSeenAt: "2026-12-01T00:00:00Z" }],
    ]);
    const ctx = makeCtx({ config: { maxPagesPerRun: 1 }, knownPages });
    await collect(ctx, ["hay"]);
    expect(pageCalls(ctx)).toEqual([CHECK_50]);
  });

  it("passe une fiche retiree (404) mais s'arrete sur une autre erreur", async () => {
    const gone = makeCtx({ override: { [CHECK_30]: new HttpError(404, CHECK_30) } });
    expect(await collect(gone, ["hay"])).toHaveLength(3);
    const down = makeCtx({ override: { [CHECK_30]: new HttpError(500, CHECK_30) } });
    await expect(collect(down, ["hay"])).rejects.toThrow("HTTP 500");
  });
});
