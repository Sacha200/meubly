<template>
  <router-link
    :to="`/produit/${product.product_id}`"
    class="flex flex-col gap-1 rounded-lg border border-gray-200 p-3 dark:border-gray-700 no-underline transition-colors hover:border-gray-400 dark:hover:border-gray-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
  >
    <div
      class="mb-2 flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-gray-50"
    >
      <img
        v-if="product.cover_url"
        :src="product.cover_url"
        alt=""
        loading="lazy"
        width="400"
        height="400"
        class="h-full w-full object-contain mix-blend-multiply"
      />
    </div>
    <span class="text-xs font-semibold uppercase tracking-wider text-primary-500" translate="no">
      {{ product.brand }}
    </span>
    <span class="line-clamp-2 font-medium leading-snug text-gray-900 dark:text-white">{{
      product.title
    }}</span>
    <span class="mt-auto font-semibold tabular-nums text-gray-900 dark:text-white"
      >Dès {{ formatPrice(product.min_price) }}</span
    >
    <span class="text-sm text-gray-600 dark:text-gray-300">
      {{ product.nb_partners }} {{ product.nb_partners > 1 ? "marchands" : "marchand" }}
    </span>
    <span
      v-if="product.best_gap > 0"
      class="self-start rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold tabular-nums text-green-800"
    >
      jusqu’à −{{ formatPrice(product.best_gap) }}
    </span>
  </router-link>
</template>

<script setup>
defineProps({
  /** Ligne de `GET /products` : product_id, brand, title, cover_url, min_price, best_gap, nb_partners. */
  product: { type: Object, required: true },
});

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const formatPrice = (value) => euros.format(Number(value));
</script>
