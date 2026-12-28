import { expect } from "storybook/test";
import preview from "../../.storybook/preview.js";
import ThemeToggle from "./ThemeToggle.vue";

const meta = preview.meta({
  tags: ["ai-generated", "needs-work"],
  component: ThemeToggle,
});

export const Light = meta.story({
  globals: { theme: "light" },
  beforeEach() {
    const keys = ["meubly-theme", "meubly-color-theme"];
    const values = keys.map((key) => localStorage.getItem(key));
    return () => {
      keys.forEach((key, index) => {
        if (values[index] === null) {
          localStorage.removeItem(key);
        } else {
          localStorage.setItem(key, values[index]);
        }
      });
      document.documentElement.classList.remove("dark");
    };
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Passer au mode sombre" }));
    await expect(canvas.getByRole("button", { name: "Passer au mode clair" })).toHaveAccessibleName(
      "Passer au mode clair"
    );
    await expect(document.documentElement).toHaveClass("dark");
  },
});

export const Dark = meta.story({ globals: { theme: "dark" } });
