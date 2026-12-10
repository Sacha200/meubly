import { randomUUID } from "node:crypto";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { adminClient, anonClient, createTestUser, deleteTestUser } from "./helpers.js";

const NORD = "d0000000-0000-4000-8000-000000000003";
const CHAISE = "e0000000-0000-4000-8000-000000000001";

/** Une ecriture refusee par RLS ou par les droits : erreur, ou 0 ligne touchee. */
function denied({ data, error }) {
  return Boolean(error) || (Array.isArray(data) && data.length === 0);
}

describe("RLS (base locale)", () => {
  let a;
  let b;
  let furnitureId;
  const forbiddenId = randomUUID();
  const admin = adminClient();
  const anon = anonClient();

  beforeAll(async () => {
    a = await createTestUser({ metadata: { username: "user_a" } });
    b = await createTestUser({ metadata: { username: "user_b" } });
    const { data, error } = await admin
      .from("furniture")
      .insert({ title: "rls-test", product_id: CHAISE })
      .select("furniture_id")
      .single();
    if (error) throw error;
    furnitureId = data.furniture_id;
  });

  afterAll(async () => {
    await deleteTestUser(a?.id).catch(() => {});
    await deleteTestUser(b?.id).catch(() => {});
    // Si une ecriture "interdite" a reussi (test rouge), ne pas laisser de trace.
    await admin.from("category").delete().eq("category_id", forbiddenId);
    await admin.from("furniture").delete().eq("furniture_id", forbiddenId);
    await admin.from("product").delete().eq("product_id", forbiddenId);
    if (!furnitureId) return;
    const { error } = await admin.from("furniture").delete().eq("furniture_id", furnitureId);
    if (error) throw error;
  });

  describe("visiteur (anon)", () => {
    it("lit le catalogue et les avis", async () => {
      const furniture = await anon
        .from("furniture")
        .select("furniture_id")
        .eq("furniture_id", furnitureId);
      expect(furniture.error).toBeNull();
      expect(furniture.data.length).toBe(1);
      expect(
        (await anon.from("review").select("review_id").eq("furniture_id", furnitureId)).error
      ).toBeNull();
    });

    it("ne voit que les offres actives", async () => {
      const statuses = ["active", "stale", "removed"];
      const { error } = await admin.from("offer").insert(
        statuses.map((status) => ({
          furniture_id: furnitureId,
          partner_id: NORD,
          url_website: "https://design-nord.example/rls",
          price: 1,
          status,
          seller_name: `rls-${status}`,
        }))
      );
      expect(error).toBeNull();

      const { data } = await anon
        .from("offer")
        .select("seller_name")
        .eq("furniture_id", furnitureId)
        .in(
          "seller_name",
          statuses.map((status) => `rls-${status}`)
        );
      expect(data).toEqual([{ seller_name: "rls-active" }]);
    });

    it("ne lit aucun profil", async () => {
      const { data, error } = await anon
        .from("profile")
        .select("user_id")
        .in("user_id", [a.id, b.id]);
      expect(Boolean(error) || data.length === 0).toBe(true);
    });

    it("n'ecrit pas le catalogue", async () => {
      expect(
        denied(
          await anon
            .from("category")
            .insert({ category_id: forbiddenId, label: "rls-pirate" })
            .select()
        )
      ).toBe(true);
      expect(
        denied(
          await anon
            .from("product")
            .insert({ product_id: forbiddenId, title: "rls-pirate" })
            .select()
        )
      ).toBe(true);
    });

    it("lit les produits", async () => {
      const { data, error } = await anon
        .from("product")
        .select("product_id")
        .eq("product_id", CHAISE);
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
    });

    it.each(["partner_product", "match_candidate"])("ne lit pas %s", async (table) => {
      const { error } = await anon.from(table).select("*").limit(1);
      expect(error).not.toBeNull();
    });
  });

  describe("utilisateur connecte", () => {
    it("lit son profil mais pas celui d'un autre", async () => {
      const own = await a.client.from("profile").select("user_id").eq("user_id", a.id);
      expect(own.data).toHaveLength(1);
      const other = await a.client.from("profile").select("user_id").eq("user_id", b.id);
      expect(other.data).toEqual([]);
    });

    it("ne peut pas modifier son role", async () => {
      const res = await a.client
        .from("profile")
        .update({ role: "ADMIN" })
        .eq("user_id", a.id)
        .select();
      expect(denied(res)).toBe(true);
      const { data } = await admin.from("profile").select("role").eq("user_id", a.id).single();
      expect(data.role).toBe("USER");
    });

    it("gere ses favoris sans voir ceux des autres", async () => {
      const add = await a.client
        .from("favorite")
        .insert({ user_id: a.id, furniture_id: furnitureId })
        .select();
      expect(add.error).toBeNull();
      expect(
        (await a.client.from("favorite").select("furniture_id").eq("furniture_id", furnitureId))
          .data
      ).toHaveLength(1);
      expect(
        (await b.client.from("favorite").select("furniture_id").eq("furniture_id", furnitureId))
          .data
      ).toEqual([]);
    });

    it("ne cree pas de favori au nom d'un autre", async () => {
      const res = await a.client
        .from("favorite")
        .insert({ user_id: b.id, furniture_id: furnitureId })
        .select();
      expect(denied(res)).toBe(true);
    });

    it("gere son avis, qu'un autre ne peut ni modifier ni supprimer", async () => {
      const created = await a.client
        .from("review")
        .insert({ user_id: a.id, furniture_id: furnitureId, rating: 5 })
        .select()
        .single();
      expect(created.error).toBeNull();
      const id = created.data.review_id;

      expect(
        denied(await b.client.from("review").update({ rating: 1 }).eq("review_id", id).select())
      ).toBe(true);
      expect(denied(await b.client.from("review").delete().eq("review_id", id).select())).toBe(
        true
      );

      const removed = await a.client.from("review").delete().eq("review_id", id).select();
      expect(removed.data).toHaveLength(1);
    });

    it("n'ecrit pas le catalogue", async () => {
      expect(
        denied(
          await a.client
            .from("furniture")
            .insert({ furniture_id: forbiddenId, product_id: CHAISE, title: "rls-pirate" })
            .select()
        )
      ).toBe(true);
    });
  });

  describe("historique de prix et tables de suivi", () => {
    const offers = {};

    beforeAll(async () => {
      for (const status of ["active", "removed"]) {
        const { data, error } = await admin
          .from("offer")
          .insert({
            furniture_id: furnitureId,
            partner_id: NORD,
            url_website: "https://design-nord.example/rls-ph",
            price: 10,
            status,
            seller_name: `rls-ph-${status}`,
          })
          .select("offer_id")
          .single();
        if (error) throw error;
        offers[status] = data.offer_id;
      }
    });

    it("anon lit l'historique d'une offre active, pas celui d'une offre retiree", async () => {
      const read = (offerId) => anon.from("price_history").select("price").eq("offer_id", offerId);
      expect((await read(offers.active)).data).toHaveLength(1);
      expect((await read(offers.removed)).data).toEqual([]);
    });

    it("anon n'ecrit pas l'historique de prix", async () => {
      expect(
        denied(
          await anon.from("price_history").insert({ offer_id: offers.active, price: 1 }).select()
        )
      ).toBe(true);
    });

    it.each([
      ["click_out", () => ({ offer_id: offers.active })],
      ["ingestion_run", () => ({ partner_id: NORD })],
    ])("%s : ni lecture ni ecriture pour anon et authenticated", async (table, row) => {
      for (const client of [anon, a.client]) {
        const filter = row();
        const read = await client.from(table).select("*").match(filter).limit(1);
        expect(Boolean(read.error) || read.data.length === 0).toBe(true);
        const result = await client.from(table).insert(filter).select();
        if (table === "ingestion_run" && result.data?.length) {
          const { error } = await admin
            .from(table)
            .delete()
            .eq("ingestion_run_id", result.data[0].ingestion_run_id);
          if (error) throw error;
        }
        expect(denied(result)).toBe(true);
      }
    });
  });

  it("n'a plus la fonction morte update_nb_offers", async () => {
    const { error } = await admin.rpc("update_nb_offers");
    expect(error).not.toBeNull();
  });
});
