<template>
  <div>
    <AppHeader />
    <main class="mx-auto max-w-6xl px-4 py-8">
      <p v-if="loading" class="text-gray-600 dark:text-gray-300">Chargement…</p>

      <div v-else-if="error" class="py-16 text-center">
        <p class="text-lg text-gray-900 dark:text-white">{{ error }}</p>
        <router-link to="/produits" class="mt-4 inline-block underline">
          Voir tous les produits
        </router-link>
      </div>

      <template v-else-if="data">
        <ProductHero
          :product="data.product"
          :variants="data.variants"
          :variant="variant"
          :offers="offers"
          :offers-loading="offersLoading"
          @select-variant="selectVariant"
        />

        <nav
          aria-label="Sections de la fiche"
          class="sticky top-0 z-10 -mx-4 mt-8 flex gap-6 overflow-x-auto border-b border-gray-200 bg-white px-4 text-sm dark:border-gray-700 dark:bg-neutral-900"
        >
          <a
            v-for="[id, label] in SECTIONS"
            :key="id"
            :href="`#${id}`"
            class="whitespace-nowrap py-3 text-gray-700 no-underline hover:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-gray-300 dark:hover:text-white"
            >{{ label }}</a
          >
        </nav>

        <section id="prix" class="scroll-mt-14 pt-8" aria-labelledby="prix-title">
          <h2 id="prix-title" class="mb-4 text-xl font-semibold text-gray-900 dark:text-white">
            Comparer les prix
          </h2>
          <p v-if="offersError" role="alert" class="text-sm text-red-700 dark:text-red-400">
            {{ offersError }}
          </p>
          <OfferList v-else-if="offers.length" :offers="offers" />
          <p v-else-if="!offersLoading" class="text-sm text-gray-600 dark:text-gray-300">
            Aucune offre pour cette variante.
          </p>
        </section>

        <section id="historique" class="scroll-mt-14 pt-10" aria-labelledby="historique-title">
          <h2
            id="historique-title"
            class="mb-4 text-xl font-semibold text-gray-900 dark:text-white"
          >
            Historique des prix
          </h2>
          <PriceHistoryChart :series="history" />
        </section>

        <section v-if="variant" id="scene" class="scroll-mt-14 pt-10" aria-labelledby="scene-title">
          <h2 id="scene-title" class="mb-4 text-xl font-semibold text-gray-900 dark:text-white">
            Imaginez-le chez vous
          </h2>
          <AiScenePanel :furniture-id="variant.furniture_id" />
        </section>

        <section v-if="variant" id="avis" class="scroll-mt-14 pt-10" aria-label="Avis">
          <!-- shortcut: avis par variante, l'API n'agrege pas encore par produit ; a revoir si les avis se dispersent -->
          <ProductReviews :product-id="variant.furniture_id" />
        </section>

        <section id="infos" class="scroll-mt-14 pt-10" aria-labelledby="infos-title">
          <h2 id="infos-title" class="mb-4 text-xl font-semibold text-gray-900 dark:text-white">
            Informations produit
          </h2>
          <p
            v-if="data.product.description"
            class="mb-4 max-w-prose text-sm leading-relaxed text-gray-700 dark:text-gray-300"
          >
            {{ data.product.description }}
          </p>
          <SpecTable :product="data.product" :variant="variant" />
        </section>

        <div class="pt-12">
          <SimilarProducts
            :product-id="data.product.product_id"
            :category-id="data.product.category_ids?.[0] ?? null"
          />
        </div>
      </template>
    </main>
    <AppFooter />
  </div>
</template>

<script setup>
import AppHeader from "../components/AppHeader.vue";
import AppFooter from "../components/AppFooter.vue";
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getPriceHistory, getProduct } from "../api/productsApi";
import { getFurnitureOffers } from "../api/offersApi";
import ProductHero from "../components/Product/ProductHero.vue";
import OfferList from "../components/Product/OfferList.vue";
import PriceHistoryChart from "../components/Product/PriceHistoryChart.vue";
import SpecTable from "../components/Product/SpecTable.vue";
import SimilarProducts from "../components/Product/SimilarProducts.vue";
import AiScenePanel from "../components/Product/AiScenePanel.vue";
import ProductReviews from "../components/Detail/ProductReviews.vue";

const SECTIONS = [
  ["prix", "Prix"],
  ["historique", "Historique des prix"],
  ["scene", "Mise en scène IA"],
  ["avis", "Avis"],
  ["infos", "Infos produit"],
];

const route = useRoute();
const router = useRouter();

const data = ref(null);
const loading = ref(true);
const error = ref("");
const offers = ref([]);
const offersLoading = ref(false);
const offersError = ref("");
const history = ref([]);

/** Variante de `?variante=`, sinon la premiere : l'API les rend de la moins chere a la plus chere. */
const variant = computed(() => {
  const variants = data.value?.variants ?? [];
  return variants.find((v) => v.furniture_id === route.query.variante) ?? variants[0] ?? null;
});

watch(
  () => route.params.productId,
  async (id) => {
    loading.value = true;
    error.value = "";
    data.value = null;
    try {
      data.value = await getProduct(id);
    } catch (e) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  },
  { immediate: true }
);

watch(
  () => variant.value?.furniture_id,
  async (id) => {
    offers.value = [];
    history.value = [];
    offersError.value = "";
    if (!id) return;
    offersLoading.value = true;
    const [offerResult, historyResult] = await Promise.allSettled([
      getFurnitureOffers(id),
      getPriceHistory(id),
    ]);
    // Une reponse d'une variante quittee entre-temps est ignoree.
    if (variant.value?.furniture_id !== id) return;
    if (offerResult.status === "fulfilled") offers.value = offerResult.value;
    else offersError.value = "Les offres n’ont pas pu être chargées.";
    if (historyResult.status === "fulfilled") history.value = historyResult.value.series;
    offersLoading.value = false;
  },
  { immediate: true }
);

/** Remplace la variante dans l'URL sans recharger la page (pas d'entree d'historique). */
const selectVariant = (id) => router.replace({ query: { ...route.query, variante: id } });
</script>
