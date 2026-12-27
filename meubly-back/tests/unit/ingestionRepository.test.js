import { beforeEach, describe, expect, it, vi } from "vitest";
import { supabase } from "../../supabase.js";
import { ingestionRepository } from "../../repositories/ingestionRepository.js";

vi.mock("../../supabase.js", () => ({ supabase: { from: vi.fn() } }));

/**
 * Faux client : `offers` tient les offres actives perimables (offer_id croissants).
 * `applyUpdate` dit si une mise a jour retire vraiment les offres du filtre.
 */
function fakeOffers(count, { applyUpdate = true } = {}) {
  const offers = Array.from({ length: count }, (_, index) => ({ offer_id: index + 1 }));
  const filters = (byStatus) => ({
    eq: () => ({ eq: (_, status) => ({ lt: () => byStatus(status) }) }),
  });
  const select = () =>
    filters((status) => {
      let after = 0;
      const query = {
        gt: (_, id) => ((after = id), query),
        order: () => query,
        limit: (size) => ({
          data: status === "active" ? offers.filter((o) => o.offer_id > after).slice(0, size) : [],
        }),
      };
      return query;
    });
  const updateIds = vi.fn((_, ids) => {
    if (applyUpdate)
      ids.forEach((id) =>
        offers.splice(
          offers.findIndex((o) => o.offer_id === id),
          1
        )
      );
    return { data: null };
  });
  const update = vi.fn(() => filters(() => ({ in: updateIds })));
  supabase.from.mockReturnValue({ select, update });
  return { offers, update, updateIds };
}

describe("ingestionRepository.expireOffers", () => {
  beforeEach(() => vi.clearAllMocks());

  it("perime 450 offres actives en trois lots de 200 au plus", async () => {
    const { offers, update, updateIds } = fakeOffers(450);

    await ingestionRepository.expireOffers("shop", new Date(), { batchSize: 200 });

    expect(update.mock.calls).toEqual(Array.from({ length: 3 }, () => [{ status: "stale" }]));
    expect(updateIds.mock.calls.map(([, ids]) => ids.length)).toEqual([200, 200, 50]);
    expect(offers).toHaveLength(0);
  });

  it("avance meme si une mise a jour ne change aucune offre", async () => {
    const { updateIds } = fakeOffers(450, { applyUpdate: false });

    await ingestionRepository.expireOffers("shop", new Date(), { batchSize: 200 });

    expect(updateIds.mock.calls.map(([, ids]) => ids.length)).toEqual([200, 200, 50]);
  });
});
