import { expect } from "storybook/test";
import preview from "../../../.storybook/preview.js";
import API_BASE from "../../api/apiBase.js";
import OfferList from "./OfferList.vue";

const lastSeenAt = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
const offers = [
  {
    offer_id: "o1",
    external_title: "Table de jardin Palissade en acier, anthracite",
    price: 614.5,
    shipping_cost: 19.9,
    total_price: 634.4,
    availability: "in_stock",
    last_seen_at: lastSeenAt,
    partner: { name: "Connox", is_affiliate: true },
  },
  {
    offer_id: "o2",
    external_title: "HAY Palissade, table d’extérieur anthracite",
    price: 649,
    shipping_cost: 0,
    total_price: 649,
    availability: "preorder",
    last_seen_at: lastSeenAt,
    partner: { name: "Nordic Nest", is_affiliate: false },
  },
];

const meta = preview.meta({
  tags: ["ai-generated"],
  component: OfferList,
  args: { offers },
});

export const MultipleMerchants = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: /chez Connox/ })).toHaveAttribute(
      "href",
      `${API_BASE}/out/o1`
    );
  },
});

export const UnknownShipping = meta.story({
  args: { offers: [{ ...offers[0], shipping_cost: null, total_price: null }, offers[1]] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/livraison : voir le site/)).toBeVisible();
  },
});

export const SingleOffer = meta.story({
  args: { offers: [offers[0]] },
});
