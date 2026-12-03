<template>
  <div>
    <ul
      class="divide-y divide-gray-200 rounded-lg border border-gray-200 dark:divide-gray-700 dark:border-gray-700"
    >
      <li
        v-for="(offer, index) in offers"
        :key="offer.offer_id"
        class="grid gap-3 p-4 sm:grid-cols-[9rem_1fr_auto_auto] sm:items-center"
      >
        <span class="font-semibold text-gray-900 dark:text-white">{{ offer.partner?.name }}</span>
        <div class="min-w-0">
          <p class="text-sm text-gray-900 dark:text-gray-100">{{ offer.external_title }}</p>
          <p class="text-xs text-gray-600 dark:text-gray-300">
            {{ deliveryText(offer) }} · prix vérifié {{ timeAgo(offer.last_seen_at) }}
          </p>
        </div>
        <div class="sm:text-right">
          <p class="font-semibold tabular-nums text-gray-900 dark:text-white">
            {{ formatPrice(comparablePrice(offer)) }}
            <span
              v-if="index === 0 && offers.length > 1"
              class="ml-1 rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-800"
              >Meilleur prix</span
            >
          </p>
          <p
            v-if="AVAILABILITY[offer.availability]"
            class="text-xs text-gray-600 dark:text-gray-300"
          >
            {{ AVAILABILITY[offer.availability] }}
          </p>
        </div>
        <a
          :href="outUrl(offer.offer_id)"
          target="_blank"
          :rel="offer.partner?.is_affiliate ? 'noopener nofollow sponsored' : 'noopener nofollow'"
          class="inline-flex items-center justify-center rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white no-underline hover:bg-black focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 dark:bg-white dark:text-gray-900"
        >
          Voir l’offre<span class="sr-only"> chez {{ offer.partner?.name }} (nouvel onglet)</span>
        </a>
      </li>
    </ul>
    <p class="mt-3 text-sm text-gray-600 dark:text-gray-300">
      Prix relevés chez chaque marchand et classés du moins cher au plus cher. Certains liens
      peuvent être affiliés : le marchand nous verse alors une commission, sans changer le prix ni
      l’ordre.
      <router-link to="/a-propos-des-prix" class="underline"
        >Comment nous relevons les prix</router-link
      >
    </p>
  </div>
</template>

<script setup>
import { outUrl } from "../../api/productsApi";
import { comparablePrice, formatPrice, timeAgo } from "./format";

defineProps({
  /** Offres d'une variante, dans l'ordre de l'API (la moins chere d'abord). */
  offers: { type: Array, required: true },
});

const AVAILABILITY = { in_stock: "En stock", out_of_stock: "Épuisé", preorder: "Sur commande" };

function deliveryText(offer) {
  if (offer.total_price == null) return "livraison : voir le site";
  return Number(offer.shipping_cost) === 0
    ? "livraison offerte"
    : `dont ${formatPrice(offer.shipping_cost)} de livraison`;
}
</script>
