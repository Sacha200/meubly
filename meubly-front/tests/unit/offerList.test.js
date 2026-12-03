import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/vue";
import API_BASE from "../../src/api/apiBase";
import OfferList from "../../src/components/Product/OfferList.vue";

const offer = (fields = {}) => ({
  offer_id: "o1",
  external_title: "Table Palissade",
  price: 614.5,
  shipping_cost: null,
  total_price: null,
  availability: "in_stock",
  last_seen_at: new Date().toISOString(),
  partner: { name: "Connox", is_affiliate: false },
  ...fields,
});

const stubs = { RouterLink: { template: "<a><slot /></a>" } };

describe("OfferList", () => {
  it("le lien d'offre passe par le clic sortant, nouvel onglet, nofollow", () => {
    render(OfferList, { props: { offers: [offer()] }, global: { stubs } });
    const link = screen.getByRole("link", { name: /Voir l’offre/ });
    expect(link.getAttribute("href")).toBe(`${API_BASE}/out/o1`);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("nofollow");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("livraison inconnue : « livraison : voir le site »", () => {
    render(OfferList, { props: { offers: [offer()] }, global: { stubs } });
    expect(screen.getByText(/livraison : voir le site/)).toBeTruthy();
  });

  it("livraison connue : prix livre affiche", () => {
    render(OfferList, {
      props: { offers: [offer({ shipping_cost: 19.9, total_price: 634.4 })] },
      global: { stubs },
    });
    expect(screen.getByText(/634,40/)).toBeTruthy();
    expect(screen.getByText(/19,90\s€ de livraison/)).toBeTruthy();
  });

  it("une ligne par offre, dans l'ordre recu", () => {
    render(OfferList, {
      props: {
        offers: [offer(), offer({ offer_id: "o2", price: 849, partner: { name: "Nordic Nest" } })],
      },
      global: { stubs },
    });
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      expect.stringContaining("Connox"),
      expect.stringContaining("Nordic Nest"),
    ]);
  });
});
