<template>
  <p v-if="!drawable" class="text-sm text-gray-600 dark:text-gray-300">
    Historique disponible après quelques jours de suivi
  </p>
  <figure v-else>
    <svg
      :viewBox="`0 0 ${W} ${H}`"
      class="w-full"
      role="img"
      :aria-label="`Évolution du prix, de ${formatPrice(bounds.minPrice)} à ${formatPrice(bounds.maxPrice)}`"
    >
      <g class="stroke-gray-200 dark:stroke-gray-700">
        <line v-for="y in [PAD, H / 2, H - PAD]" :key="y" :x1="PAD" :x2="W - PAD" :y1="y" :y2="y" />
      </g>
      <text :x="PAD" :y="PAD - 6" class="fill-gray-500 text-[11px]">
        {{ formatPrice(bounds.maxPrice) }}
      </text>
      <text :x="PAD" :y="H - PAD + 14" class="fill-gray-500 text-[11px]">
        {{ formatPrice(bounds.minPrice) }}
      </text>
      <polyline
        v-for="(line, i) in lines"
        :key="line.partner_name"
        :points="line.points"
        fill="none"
        stroke-width="2"
        :class="COLORS[i % COLORS.length]"
      />
    </svg>
    <figcaption class="mt-2 flex flex-wrap gap-4 text-sm text-gray-700 dark:text-gray-300">
      <span v-for="(line, i) in lines" :key="line.partner_name" class="flex items-center gap-2">
        <svg width="16" height="4" aria-hidden="true">
          <line x1="0" x2="16" y1="2" y2="2" stroke-width="3" :class="COLORS[i % COLORS.length]" />
        </svg>
        {{ line.partner_name }}
      </span>
    </figcaption>
    <table class="sr-only">
      <caption>
        Historique des prix par marchand
      </caption>
      <thead>
        <tr>
          <th scope="col">Marchand</th>
          <th scope="col">Date</th>
          <th scope="col">Prix</th>
        </tr>
      </thead>
      <tbody>
        <template v-for="serie in series" :key="serie.partner_name">
          <tr v-for="point in serie.points" :key="point.observed_at">
            <td>{{ serie.partner_name }}</td>
            <td>{{ new Date(point.observed_at).toLocaleDateString("fr-FR") }}</td>
            <td>{{ formatPrice(point.price) }}</td>
          </tr>
        </template>
      </tbody>
    </table>
  </figure>
</template>

<script setup>
import { computed } from "vue";
import { formatPrice } from "./format";

const props = defineProps({
  /** `GET /furnitures/:id/price-history` : [{ partner_name, points: [{ observed_at, price }] }]. */
  series: { type: Array, required: true },
});

const W = 600;
const H = 200;
const PAD = 24;
const COLORS = [
  "stroke-primary-500",
  "stroke-gray-900 dark:stroke-gray-100",
  "stroke-emerald-600",
  "stroke-sky-600",
];

// Une courbe demande 2 releves chez un meme marchand.
const drawable = computed(() => props.series.some((s) => s.points.length >= 2));

const bounds = computed(() => {
  const points = props.series.flatMap((s) => s.points);
  const times = points.map((p) => new Date(p.observed_at).getTime());
  const prices = points.map((p) => Number(p.price));
  return {
    minTime: Math.min(...times),
    maxTime: Math.max(...times),
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
  };
});

/** Coordonnees SVG ; un axe sans amplitude est centre. */
const lines = computed(() => {
  const { minTime, maxTime, minPrice, maxPrice } = bounds.value;
  const x = (t) =>
    maxTime === minTime ? W / 2 : PAD + ((t - minTime) / (maxTime - minTime)) * (W - 2 * PAD);
  const y = (p) =>
    maxPrice === minPrice
      ? H / 2
      : H - PAD - ((p - minPrice) / (maxPrice - minPrice)) * (H - 2 * PAD);
  return props.series.map((s) => ({
    partner_name: s.partner_name,
    points: s.points
      .map(
        (p) => `${x(new Date(p.observed_at).getTime()).toFixed(1)},${y(Number(p.price)).toFixed(1)}`
      )
      .join(" "),
  }));
});
</script>
