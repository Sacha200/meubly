// Commande de collecte : npm run ingest -- --partner <nom> | --all [--brand <marque>] [--dry-run]
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import dotenv from "dotenv";
import { adapters } from "./adapters/index.js";
import { canonicalBrand, commonBrands } from "./brands.js";
import { createPoliteFetch } from "./politeFetch.js";
import { runPartner } from "./run.js";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "host.docker.internal"]);
const USAGE = "Usage : npm run ingest -- --partner <nom> | --all [--brand <marque>] [--dry-run]";
const noop = async () => {};

/** Depot qui lit la base mais n'ecrit rien : les compteurs d'un passage a blanc. */
export const dryRun = (repo) => ({
  ...repo,
  startRun: async () => null,
  finishRun: noop,
  upsertPartnerProduct: async () => null,
  createProduct: async () => null,
  createFurniture: async (item) => `dry-run:${item.externalId}`,
  fillEmptyFields: noop,
  upsertOffer: noop,
  addCandidates: noop,
  expireOffers: noop,
  purgeOldClicks: noop,
});

/**
 * Collecte les marchands demandes. Les marques sont lues chez tous les marchands actifs : on ne
 * collecte que celles vendues par au moins deux d'entre eux, chacun avec ses propres noms.
 * Un marchand sans marque commune (ou dont les marques n'ont pas pu etre lues) est ignore :
 * une execution vide perimerait toutes ses offres.
 * @param {{
 *   partners: { partner_id: string, name: string, adapter: string, adapter_config: object }[],
 *   only?: string, brand?: string, repo: object, fetchText: (url: string) => Promise<string>,
 *   registry?: Record<string, import("./adapters/index.js").Adapter>, log?: (line: string) => void,
 * }} options
 */
export async function ingestPartners({
  partners,
  only,
  brand,
  repo,
  fetchText,
  registry = adapters,
  log = console.log,
}) {
  const usable = partners.filter((partner) => registry[partner.adapter]);
  const sets = [];
  for (const partner of usable) {
    try {
      const ctx = { config: partner.adapter_config, fetchText };
      sets.push(await registry[partner.adapter].listBrands(ctx));
    } catch (error) {
      log(`${partner.name} : marques illisibles (${error.message})`);
      sets.push(new Set());
    }
  }
  const common = commonBrands(sets);
  if (brand) {
    const wanted = canonicalBrand(brand);
    for (const name of common) if (name !== wanted) common.delete(name);
  }

  const results = [];
  for (const [i, partner] of usable.entries()) {
    if (only && partner.name.toLowerCase() !== only.toLowerCase()) continue;
    const brands = new Set([...sets[i]].filter((name) => common.has(canonicalBrand(name))));
    if (!brands.size) {
      log(`${partner.name} : aucune marque commune, ignore`);
      continue;
    }
    const adapter = registry[partner.adapter];
    const result = await runPartner({ partner, adapter, brands, repo, fetchText });
    log(
      `${partner.name} : ${result.status}, ${result.seen} vus, ${result.created} crees, ` +
        `${result.updated} mis a jour, ${result.errors.length} erreurs`
    );
    results.push(result);
  }
  return results;
}

/** Sans SUPABASE_URL, prend la stack locale du .env racine, comme les tests base. */
function useLocalStackByDefault() {
  if (process.env.SUPABASE_URL) return;
  const local = {};
  dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)), processEnv: local });
  if (!local.SERVICE_ROLE_KEY) throw new Error("SERVICE_ROLE_KEY absente du .env racine.");
  process.env.SUPABASE_URL = local.SUPABASE_PUBLIC_URL || "http://127.0.0.1:54321";
  process.env.SUPABASE_SERVICE_ROLE_KEY = local.SERVICE_ROLE_KEY;
}

async function main() {
  const { values } = parseArgs({
    options: {
      partner: { type: "string" },
      all: { type: "boolean" },
      brand: { type: "string" },
      "dry-run": { type: "boolean" },
    },
  });
  if (!values.all === !values.partner) throw new Error(USAGE);
  useLocalStackByDefault();
  const host = new URL(process.env.SUPABASE_URL).hostname;
  if (!LOCAL_HOSTS.has(host) && process.env.INGEST_ALLOW_REMOTE !== "1") {
    throw new Error(`Base distante (${host}) refusee : INGEST_ALLOW_REMOTE=1 pour l'autoriser.`);
  }

  // Import tardif : supabase.js lit process.env au chargement.
  const { ingestionRepository } = await import("../repositories/ingestionRepository.js");
  const repo = values["dry-run"] ? dryRun(ingestionRepository) : ingestionRepository;
  const partners = await repo.listActiveAdapterPartners();
  if (
    values.partner &&
    !partners.some((p) => p.name.toLowerCase() === values.partner.toLowerCase())
  ) {
    throw new Error(`Marchand inconnu ou sans adaptateur : ${values.partner}`);
  }

  const results = await ingestPartners({
    partners,
    only: values.partner,
    brand: values.brand,
    repo,
    fetchText: createPoliteFetch(),
  });
  // Apres chaque collecte, pas seulement --all : le workflow lance un marchand par tache.
  await repo.purgeOldClicks(new Date());
  if (results.some((result) => result.status === "failed")) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
