import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/vue";
import PriceHistoryChart from "../../src/components/Product/PriceHistoryChart.vue";

const point = (day, price) => ({ observed_at: `2026-11-${day}T10:00:00Z`, price });

describe("PriceHistoryChart", () => {
  it("moins de 2 points : texte de repli", () => {
    render(PriceHistoryChart, {
      props: { series: [{ partner_name: "Connox", points: [point(10, 600)] }] },
    });
    expect(screen.getByText("Historique disponible après quelques jours de suivi")).toBeTruthy();
  });

  it("une polyline par marchand, et un tableau pour les lecteurs d'ecran", () => {
    const { container } = render(PriceHistoryChart, {
      props: {
        series: [
          { partner_name: "Connox", points: [point(10, 600), point(12, 614.5)] },
          { partner_name: "Nordic Nest", points: [point(10, 900), point(12, 849)] },
        ],
      },
    });
    expect(container.querySelectorAll("polyline")).toHaveLength(2);
    expect(screen.getByRole("table")).toBeTruthy();
  });
});
