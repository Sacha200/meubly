import { expect } from "storybook/test";
import preview from "../../../.storybook/preview.js";
import SpecTable from "./SpecTable.vue";

const product = {
  product_id: "p1",
  brand: "HAY",
  title: "Table Palissade",
  description: "Table de jardin en acier galvanisé.",
  designer: "Ronan et Erwan Bouroullec",
  cover_url: null,
  category_ids: ["c1"],
};

const variant = {
  furniture_id: "v1",
  variant_label: "Anthracite",
  gtin: "5710441202769",
  cached_min_price: 614.5,
  size_width: 170,
  size_height: 75,
  size_depth: 90,
  weight_kg: 34,
  attributes: { Matière: "Acier galvanisé", Finition: "Anthracite" },
  images: [],
};

const meta = preview.meta({
  tags: ["ai-generated"],
  component: SpecTable,
  args: { product, variant },
});

export const FullSpecs = meta.story({});

export const WithoutVariant = meta.story({
  args: { product: { ...product, designer: null }, variant: null },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("cell", { name: "HAY" })).toBeVisible();
    await expect(canvas.queryByRole("rowheader", { name: "Designer" })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("rowheader", { name: "Dimensions" })).not.toBeInTheDocument();
  },
});
