<template>
  <div class="grid grid-cols-1 gap-8 md:grid-cols-2">
    <div class="flex min-w-0 gap-3">
      <div v-if="images.length > 1" class="flex flex-col gap-2" aria-label="Images du produit">
        <button
          v-for="(url, i) in images.slice(0, 6)"
          :key="url"
          type="button"
          :aria-label="`Image ${i + 1}`"
          :aria-current="i === activeImage"
          class="h-16 w-16 overflow-hidden rounded-md border bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          :class="
            i === activeImage
              ? 'border-gray-900 dark:border-white'
              : 'border-gray-200 dark:border-gray-700'
          "
          @click="activeImage = i"
        >
          <img :src="url" alt="" class="h-full w-full object-contain mix-blend-multiply" />
        </button>
      </div>
      <div
        class="flex aspect-square min-w-0 flex-1 items-center justify-center overflow-hidden rounded-lg bg-gray-50"
      >
        <img
          v-if="images[activeImage]"
          :src="images[activeImage]"
          :alt="`${product.title}${variant?.variant_label ? `, ${variant.variant_label}` : ''}`"
          class="h-full w-full object-contain mix-blend-multiply"
        />
      </div>
    </div>

    <div>
      <p class="text-xs font-semibold uppercase tracking-wider text-primary-500" translate="no">
        {{ product.brand }}
      </p>
      <div class="flex items-start justify-between gap-4">
        <h1 class="text-2xl font-semibold text-gray-900 dark:text-white" translate="no">
          {{ product.title }}
        </h1>
        <button
          v-if="auth.isAuthenticated"
          type="button"
          :aria-pressed="isFavorite"
          aria-label="Ajouter aux favoris"
          class="rounded-full p-2 text-gray-900 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-white dark:hover:bg-neutral-800"
          :disabled="favoriteBusy"
          @click="toggleFavorite"
        >
          <svg width="22" height="20" viewBox="0 0 25 22" aria-hidden="true">
            <path
              d="M6.9 1.75C3.8 1.75 1.25 4.08 1.25 6.95c0 2.32.98 7.83 10.67 13.4a1.2 1.2 0 0 0 1.16 0C22.77 14.78 23.75 9.27 23.75 6.95c0-2.87-2.55-5.2-5.65-5.2-3.1 0-5.6 3.12-5.6 3.12S10 1.75 6.9 1.75Z"
              stroke="currentColor"
              stroke-width="1.5"
              :fill="isFavorite ? 'currentColor' : 'none'"
            />
          </svg>
        </button>
      </div>
      <p v-if="product.designer" class="mt-1 text-sm text-gray-600 dark:text-gray-300">
        Design {{ product.designer }}
      </p>

      <VariantPicker
        :variants="variants"
        :model-value="variant?.furniture_id ?? null"
        @update:model-value="emit('select-variant', $event)"
      />

      <div
        class="mt-6 rounded-lg border border-gray-200 p-4 dark:border-gray-700"
        aria-live="polite"
      >
        <p v-if="offersLoading" class="text-sm text-gray-600 dark:text-gray-300">
          Chargement des offres…
        </p>
        <template v-else-if="best">
          <p class="text-sm text-gray-600 dark:text-gray-300">
            Meilleur prix{{ best.total_price != null ? " livraison incluse" : "" }}
          </p>
          <p class="text-3xl font-semibold tabular-nums text-gray-900 dark:text-white">
            {{ formatPrice(comparablePrice(best)) }}
          </p>
          <p class="text-sm text-gray-600 dark:text-gray-300">
            chez {{ best.partner?.name }} · {{ offers.length }}
            {{ offers.length > 1 ? "offres" : "offre" }}
          </p>
          <p
            v-if="saving > 0"
            class="mt-1 text-sm font-semibold text-green-800 dark:text-green-400"
          >
            Jusqu’à {{ formatPrice(saving) }} d’économie par rapport à l’offre la plus chère
          </p>
          <a
            :href="outUrl(best.offer_id)"
            target="_blank"
            :rel="best.partner?.is_affiliate ? 'noopener nofollow sponsored' : 'noopener nofollow'"
            class="mt-4 inline-flex rounded-md bg-primary-500 px-5 py-2.5 font-medium text-white no-underline hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
          >
            Voir l’offre<span class="sr-only"> chez {{ best.partner?.name }} (nouvel onglet)</span>
          </a>
        </template>
        <template v-else>
          <p class="font-semibold text-gray-900 dark:text-white">Plus d’offre pour le moment</p>
          <p class="text-sm text-gray-600 dark:text-gray-300">
            Aucun marchand suivi ne propose cette variante aujourd’hui. Essayez une autre variante.
          </p>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from "vue";
import { outUrl } from "../../api/productsApi";
import { addFavorite, getUserFavorites, removeFavorite } from "../../api/favoritesApi";
import { useAuthStore } from "../../stores/authStore";
import VariantPicker from "./VariantPicker.vue";
import { comparablePrice, formatPrice } from "./format";

const props = defineProps({
  product: { type: Object, required: true },
  variants: { type: Array, required: true },
  variant: { type: Object, default: null },
  /** Offres de la variante, la moins chere d'abord. */
  offers: { type: Array, required: true },
  offersLoading: { type: Boolean, default: false },
});
const emit = defineEmits(["select-variant"]);

const auth = useAuthStore();
const activeImage = ref(0);
const isFavorite = ref(false);
const favoriteBusy = ref(false);

const images = computed(() =>
  props.variant?.images?.length
    ? props.variant.images
    : [props.variant?.cover_url ?? props.product.cover_url].filter(Boolean)
);
const best = computed(() => props.offers[0] ?? null);
const saving = computed(() =>
  props.offers.length < 2
    ? 0
    : Math.max(...props.offers.map(comparablePrice)) - comparablePrice(best.value)
);

watch(
  () => [props.variant?.furniture_id, auth.isAuthenticated],
  async ([id, loggedIn]) => {
    activeImage.value = 0;
    isFavorite.value = false;
    if (!id || !loggedIn) return;
    const favorites = await getUserFavorites();
    isFavorite.value = favorites.some((f) => (f.furniture?.furniture_id ?? f.furniture_id) === id);
  },
  { immediate: true }
);

async function toggleFavorite() {
  favoriteBusy.value = true;
  try {
    const id = props.variant.furniture_id;
    await (isFavorite.value ? removeFavorite(id) : addFavorite(id));
    isFavorite.value = !isFavorite.value;
  } catch (e) {
    console.error("Favori :", e.message);
  } finally {
    favoriteBusy.value = false;
  }
}
</script>
