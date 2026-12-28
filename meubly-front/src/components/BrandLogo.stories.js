import { expect } from "storybook/test";
import preview from "../../.storybook/preview.js";
import BrandLogo from "./BrandLogo.vue";

const meta = preview.meta({
  tags: ["ai-generated", "needs-work"],
  component: BrandLogo,
});

export const Wordmark = meta.story({});

export const Compact = meta.story({
  args: { compact: true, size: 24 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "Prixoli" })).toHaveAccessibleName("Prixoli");
  },
});

export const CssCheck = meta.story({
  args: { compact: true },
  play: async ({ canvas }) => {
    const logo = canvas.getByRole("img", { name: "Prixoli" });
    await expect(getComputedStyle(logo).display).toBe("inline-flex");
  },
});
