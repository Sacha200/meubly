import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/vue";
import { createPinia } from "pinia";

vi.mock("../../src/supabase", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { user: { id: "u1", user_metadata: { username: "Johndoe" } } } },
        error: null,
      }),
      onAuthStateChange: vi.fn(),
    },
  },
}));

const { default: AppHeader } = await import("../../src/components/AppHeader.vue");

describe("en-tete, utilisateur connecte", () => {
  it("n'affiche que « Se deconnecter » : ni nom, ni role, ni « Connecte »", async () => {
    sessionStorage.setItem("role", "USER");
    const { container } = render(AppHeader, {
      global: {
        plugins: [createPinia()],
        stubs: { RouterLink: { props: ["to"], template: '<a :href="to"><slot /></a>' } },
      },
    });
    expect(await screen.findByRole("button", { name: "Se déconnecter" })).toBeTruthy();
    expect(container.textContent).not.toMatch(/Johndoe|Utilisateur|Connecté/);
  });
});
