import { expect } from "storybook/test";
import preview from "../../../.storybook/preview.js";
import PriceHistoryChart from "./PriceHistoryChart.vue";

const series = [
  {
    partner_name: "Connox",
    points: [
      { observed_at: "2026-11-10T10:00:00Z", price: 679 },
      { observed_at: "2026-11-14T10:00:00Z", price: 649 },
      { observed_at: "2026-11-20T10:00:00Z", price: 614.5 },
    ],
  },
  {
    partner_name: "Nordic Nest",
    points: [
      { observed_at: "2026-11-10T10:00:00Z", price: 699 },
      { observed_at: "2026-11-14T10:00:00Z", price: 699 },
      { observed_at: "2026-11-20T10:00:00Z", price: 649 },
    ],
  },
];

const meta = preview.meta({
  tags: ["ai-generated"],
  component: PriceHistoryChart,
  args: { series },
});

export const MultipleSeries = meta.story({});

export const SingleSeries = meta.story({
  args: { series: [series[0]] },
});

export const InsufficientPoints = meta.story({
  args: { series: [{ ...series[0], points: [series[0].points[0]] }] },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByText("Historique disponible après quelques jours de suivi")
    ).toBeVisible();
  },
});
