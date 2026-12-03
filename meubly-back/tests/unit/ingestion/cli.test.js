import { describe, it, expect, vi } from "vitest";
import { dryRun, ingestPartners } from "../../../ingestion/cli.js";

const partner = (name, brands) => ({
  partner_id: name,
  name,
  adapter: "fake",
  adapter_config: { name, brands },
});

/** Adaptateur factice : ses marques viennent de la config, il note celles qu'on lui demande. */
function fakeRegistry(items = []) {
  const asked = {};
  const fake = {
    async listBrands({ config }) {
      if (!config.brands) throw new Error("hors ligne");
      return new Set(config.brands);
    },
    async *listItems({ config }, brands) {
      asked[config.name] = [...brands];
      yield* items;
    },
  };
  return { registry: { fake }, asked };
}

/** Depot de test : chaque methode est un espion, les lectures ne trouvent rien. */
function fakeRepo() {
  return {
    startRun: vi.fn(async () => 1),
    finishRun: vi.fn(),
    knownPages: vi.fn(async () => new Map()),
    furnitureByGtin: vi.fn(async () => null),
    findSimilar: vi.fn(async () => []),
    productIdsForPage: vi.fn(async () => []),
    upsertPartnerProduct: vi.fn(async () => "pp"),
    createProduct: vi.fn(async () => "p"),
    createFurniture: vi.fn(async () => "f"),
    fillEmptyFields: vi.fn(),
    upsertOffer: vi.fn(),
    addCandidates: vi.fn(),
    expireOffers: vi.fn(),
    purgeOldClicks: vi.fn(),
  };
}

const run = (partners, options = {}) => {
  const { registry, asked } = fakeRegistry(options.items);
  const log = vi.fn();
  const repo = options.repo ?? fakeRepo();
  const done = ingestPartners({
    partners,
    repo,
    registry,
    log,
    fetchText: async () => "",
    ...options,
  });
  return done.then((results) => ({ results, asked, log, repo }));
};

describe("ingestPartners", () => {
  it("lit chez chaque marchand ses propres noms des marques communes", async () => {
    const { results, asked, log } = await run([
      partner("A", ["hay denmark", "muuto"]),
      partner("B", ["hay"]),
      partner("C", ["gubi"]),
    ]);
    expect(asked).toEqual({ A: ["hay denmark"], B: ["hay"] });
    expect(results).toHaveLength(2);
    expect(log).toHaveBeenCalledWith("C : aucune marque commune, ignore");
  });

  it("ignore un marchand dont les marques sont illisibles, sans le perimer", async () => {
    const { asked, log } = await run([
      partner("A", ["hay"]),
      partner("B", null),
      partner("C", ["hay"]),
    ]);
    expect(asked).toEqual({ A: ["hay"], C: ["hay"] });
    expect(log).toHaveBeenCalledWith("B : marques illisibles (hors ligne)");
  });

  it("ne collecte que le marchand et la marque demandes", async () => {
    const { asked } = await run([partner("A", ["hay", "muuto"]), partner("B", ["hay", "muuto"])], {
      only: "b",
      brand: "HAY",
    });
    expect(asked).toEqual({ B: ["hay"] });
  });
});

describe("dryRun", () => {
  it("compte sans rien ecrire", async () => {
    const repo = fakeRepo();
    const item = { externalId: "v1", pageId: "p1", gtin: "5710441309116", brand: "HAY" };
    const { results } = await run([partner("A", ["hay"]), partner("B", ["hay"])], {
      only: "A",
      repo: dryRun(repo),
      items: [item],
    });
    expect(results[0]).toMatchObject({ status: "succeeded", seen: 1, created: 1 });
    for (const write of ["startRun", "createFurniture", "upsertOffer", "expireOffers"]) {
      expect(repo[write]).not.toHaveBeenCalled();
    }
  });
});
