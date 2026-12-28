import { expect } from "storybook/test";
import preview from "../../../.storybook/preview.js";
import ProductTile from "./ProductTile.vue";

const product = {
  product_id: 42,
  brand: "Atelier du Bois",
  title: "Chaise de salle à manger en chêne",
  cover_url: "./assets/meuble1.webp",
  min_price: 189,
  nb_partners: 3,
  best_gap: 40,
};

const meta = preview.meta({
  tags: ["ai-generated", "needs-work"],
  component: ProductTile,
  args: { product },
  parameters: { layout: "centered" },
});

export const MultipleMerchants = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getByRole("link", { name: new RegExp(args.product.title) })
    ).toHaveAttribute("href", "/produit/42");
  },
});

export const SingleMerchant = meta.story({
  args: { product: { ...product, nb_partners: 1, best_gap: 0 } },
});

export const WithoutCover = meta.story({
  args: { product: { ...product, cover_url: null, nb_partners: 2, best_gap: 0 } },
});
