// Adaptateur Nordic Nest : fiches listees par le plan du site, lues dans le JSON-LD de chaque page.
import { pickGtin } from "../gtin.js";
import { normText } from "../text.js";
import { HttpError } from "../politeFetch.js";

const MAX_IMAGES = 6;
const MAX_DESCRIPTION = 900;
const BRAND_PAGE = /\/marques-de-design\/([^/]+)\/[^/?#]+\/$/;
const AVAILABILITY = {
  InStock: "in_stock",
  LimitedAvailability: "in_stock",
  OutOfStock: "out_of_stock",
  SoldOut: "out_of_stock",
  Discontinued: "out_of_stock",
};

const locs = (xml) =>
  [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));

/** Marque d'une URL de fiche, normalisee ; null pour les designers, rayons et pages de marque. */
function brandOf(url) {
  const match = BRAND_PAGE.exec(url);
  return match ? normText(match[1].replace(/-+/g, " ")) : null;
}

/** Fiches produit d'un plan du site : seules elles portent des images (pas les pages de rayon). */
const productLocs = (xml) =>
  xml
    .split("<url>")
    .slice(1)
    .filter((entry) => entry.includes("<image:image>"))
    .flatMap(locs);

/** URL des fiches de marque, sur tous les plans du site. */
async function brandPages({ config, fetchText }) {
  const pages = [];
  for (const sitemap of locs(await fetchText(config.baseUrl + config.sitemapIndex))) {
    pages.push(...productLocs(await fetchText(sitemap)).filter(brandOf));
  }
  return pages;
}

/** Objets JSON-LD de la page, a plat ; un bloc illisible est ignore. */
function jsonLd(html) {
  return [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].flatMap(
    ([, json]) => {
      try {
        return [].concat(JSON.parse(json));
      } catch {
        return [];
      }
    }
  );
}

/** Prix de vente : la specification sans priceType (l'autre est le prix barre). */
function priceOf(offer) {
  const spec = [].concat(offer?.priceSpecification ?? []).find((s) => !s.priceType);
  return Number(offer?.price ?? spec?.price);
}

/** Une fiche -> un ScrapedItem par variante (un Product par variante dans le JSON-LD). */
function* toItems(pageUrl, html) {
  const objects = jsonLd(html);
  const crumbs = objects.find((o) => o["@type"] === "BreadcrumbList")?.itemListElement ?? [];
  const title = crumbs.at(-1)?.name;
  const categoryHint =
    crumbs
      .slice(0, -1)
      .map((c) => c.name)
      .join(" > ") || null;
  for (const product of objects.filter((o) => o["@type"] === "Product")) {
    const offer = [].concat(product.offers ?? [])[0];
    const price = priceOf(offer);
    if (!product.sku || !(price > 0)) continue;
    const name = String(product.name ?? "");
    const productTitle = title && name.startsWith(title) ? title : name;
    yield {
      externalId: String(product.sku),
      pageId: new URL(pageUrl).pathname,
      pageUpdatedAt: null,
      url: product.url ?? pageUrl,
      brand: product.brand?.name ?? product.manufacturer ?? "",
      productTitle,
      variantLabel: name.slice(productTitle.length).replace(/^,\s*/, ""),
      gtin: pickGtin(product.gtin, product.gtin13, product.gtin8),
      manufacturerRef: null,
      price,
      availability: AVAILABILITY[String(offer?.availability).split("/").pop()] ?? "unknown",
      images: []
        .concat(product.image ?? [])
        .filter((src) => !src.includes("?"))
        .slice(0, MAX_IMAGES),
      description: product.description
        ? String(product.description).slice(0, MAX_DESCRIPTION)
        : null,
      attributes: {},
      weightKg: null,
      categoryHint,
    };
  }
}

/** @type {import("./index.js").Adapter} */
export const nordicnest = {
  staleAfterDays: 7, // Le roulement de maxPagesPerRun fiches prend environ cinq nuits.

  async listBrands(ctx) {
    return new Set((await brandPages(ctx)).map(brandOf));
  },

  /**
   * Lecture par roulement : fiches jamais vues d'abord, puis les plus anciennes,
   * dans la limite de maxPagesPerRun (le catalogue entier ne tient pas dans une execution).
   */
  async *listItems(ctx, brands) {
    const lastSeen = (url) => ctx.knownPages?.get(new URL(url).pathname)?.lastSeenAt ?? "";
    const pages = (await brandPages(ctx))
      .filter((url) => brands.has(brandOf(url)))
      .sort((a, b) => lastSeen(a).localeCompare(lastSeen(b)))
      .slice(0, ctx.config.maxPagesPerRun ?? Infinity);
    for (const url of pages) {
      let html;
      try {
        html = await ctx.fetchText(url);
      } catch (error) {
        // Fiche retiree depuis le plan du site : on passe ; un blocage ou une panne arrete tout.
        if (error instanceof HttpError && [404, 410].includes(error.status)) continue;
        throw error;
      }
      yield* toItems(url, html);
    }
  },
};
