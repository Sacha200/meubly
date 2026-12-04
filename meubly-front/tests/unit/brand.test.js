import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/vue";
import { createPinia } from "pinia";
import { readFileSync } from "node:fs";

vi.mock("../../src/supabase", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
}));

const { default: AppHeader } = await import("../../src/components/AppHeader.vue");
const { default: AppFooter } = await import("../../src/components/AppFooter.vue");
const { default: AboutPricesView } = await import("../../src/views/AboutPricesView.vue");

const global = {
  plugins: [createPinia()],
  stubs: { RouterLink: { props: ["to"], template: '<a :href="to"><slot /></a>' } },
};

describe("marque Prixoli", () => {
  it("l'en-tete affiche Prixoli, plus Meubly", () => {
    const { container } = render(AppHeader, { global });
    expect(screen.getByRole("link", { name: /Prixoli/ })).toBeTruthy();
    expect(container.textContent).not.toContain("Meubly");
  });

  it("le pied de page affiche Prixoli et mene a la page sur les prix", () => {
    const { container } = render(AppFooter, { global });
    expect(container.textContent).toContain("Prixoli");
    expect(container.textContent).not.toContain("Meubly");
    expect(screen.getByRole("link", { name: "À propos de nos prix" }).getAttribute("href")).toBe(
      "/a-propos-des-prix"
    );
  });

  it("le titre de l'onglet est Prixoli, page en francais", () => {
    const html = readFileSync("index.html", "utf8"); // vitest tourne depuis meubly-front;
    expect(html).toMatch(/<title>[^<]*Prixoli[^<]*<\/title>/);
    expect(html).toContain('<html lang="fr">');
  });

  it("la page sur les prix repond aux quatre questions", () => {
    render(AboutPricesView, {
      global: { ...global, stubs: { ...global.stubs, AppHeader: true, AppFooter: true } },
    });
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent.trim())).toEqual([
      "D’où viennent les prix",
      "À quelle fréquence",
      "Comment les offres sont classées",
      "Vous êtes un marchand ?",
    ]);
  });
});
