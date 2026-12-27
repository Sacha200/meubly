import { describe, expect, it, vi } from "vitest";
import { BlockedError } from "../../../ingestion/politeFetch.js";
import { runPartner } from "../../../ingestion/run.js";

function setup({ failWith, ...adapterOptions } = {}) {
  const repo = {
    startRun: vi.fn().mockResolvedValue(1),
    finishRun: vi.fn(),
    knownPages: vi.fn().mockResolvedValue(new Map()),
    expireOffers: vi.fn(),
  };
  const now = new Date("2026-12-27T00:00:00Z");
  const run = () =>
    runPartner({
      partner: { partner_id: "shop", adapter_config: {} },
      adapter: {
        async *listItems() {
          yield* [];
          if (failWith) throw failWith;
        },
        ...adapterOptions,
      },
      brands: new Set(),
      repo,
      fetchText: vi.fn(),
      now,
    });
  return { repo, now, run };
}

describe("runPartner, peremption et fin d execution", () => {
  it("perime apres 3 jours par defaut", async () => {
    const { repo, now, run } = setup();
    await run();
    expect(repo.expireOffers).toHaveBeenCalledWith(
      "shop",
      now,
      expect.objectContaining({ staleAfterDays: 3 })
    );
  });

  it("utilise le delai de 7 jours de l adaptateur", async () => {
    const { repo, now, run } = setup({ staleAfterDays: 7 });
    await run();
    expect(repo.expireOffers).toHaveBeenCalledWith(
      "shop",
      now,
      expect.objectContaining({ staleAfterDays: 7 })
    );
  });

  it("note un depassement de delai a la peremption et clot l execution en echec", async () => {
    const { repo, run } = setup();
    const message = "canceling statement due to statement timeout";
    repo.expireOffers.mockRejectedValue(new Error(message));

    const result = await run();

    expect(result).toMatchObject({ status: "failed", errors: [{ externalId: null, message }] });
    expect(repo.finishRun).toHaveBeenCalledTimes(1);
    expect(repo.finishRun).toHaveBeenCalledWith(1, result);
  });

  it("clot un catalogue bloque en echec sans rien perimer", async () => {
    const { repo, run } = setup({ failWith: new BlockedError("403") });

    const result = await run();

    expect(result.status).toBe("failed");
    expect(repo.expireOffers).not.toHaveBeenCalled();
    expect(repo.finishRun).toHaveBeenCalledTimes(1);
    expect(repo.finishRun).toHaveBeenCalledWith(1, result);
  });
});
