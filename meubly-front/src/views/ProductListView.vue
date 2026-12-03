<template>
  <div>
    <AppHeader />
    <main class="mx-auto max-w-6xl px-4 pb-12">
      <div class="my-6">
        <h1 class="text-2xl font-semibold text-gray-900 dark:text-white">
          Meubles de designer comparés
        </h1>
        <p class="mt-1 text-sm text-gray-600 dark:text-gray-300" aria-live="polite">
          <template v-if="!loading && !error">{{ total }} produits</template>
        </p>
      </div>

      <CatalogFilters
        :model-value="filters"
        :categories="categories"
        @update:model-value="applyFilters"
      />

      <div class="mt-6">
        <p
          v-if="loading"
          class="py-12 text-center text-gray-600 dark:text-gray-300"
          aria-live="polite"
        >
          Chargement…
        </p>
        <div v-else-if="error" role="alert" class="py-12 text-center">
          <p class="mb-3 text-gray-800 dark:text-gray-200">
            Impossible de charger les produits : {{ error }}
          </p>
          <button
            type="button"
            class="rounded-lg bg-gray-900 px-4 py-2 text-white hover:bg-black dark:bg-white dark:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            @click="load"
          >
            Réessayer
          </button>
        </div>
        <p
          v-else-if="items.length === 0"
          class="py-12 text-center text-gray-600 dark:text-gray-300"
        >
          Aucun produit ne correspond
        </p>
        <ul v-else class="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          <li v-for="product in items" :key="product.product_id" class="flex">
            <ProductTile :product="product" class="w-full" />
          </li>
        </ul>
      </div>

      <nav
        v-if="!loading && !error && total > 0"
        class="mt-8 flex items-center justify-center gap-4"
        aria-label="Pagination"
      >
        <button
          type="button"
          :disabled="page <= 1"
          class="rounded-lg border border-gray-900 px-4 py-2 dark:border-gray-300 dark:text-white disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          @click="goToPage(page - 1)"
        >
          Précédent
        </button>
        <span class="text-sm text-gray-700 tabular-nums dark:text-gray-300"
          >Page {{ page }} sur {{ lastPage }}</span
        >
        <button
          type="button"
          :disabled="page >= lastPage"
          class="rounded-lg border border-gray-900 px-4 py-2 dark:border-gray-300 dark:text-white disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          @click="goToPage(page + 1)"
        >
          Suivant
        </button>
      </nav>
    </main>
    <AppFooter />
  </div>
</template>

<script setup>
import AppHeader from "../components/AppHeader.vue";
import AppFooter from "../components/AppFooter.vue";
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import CatalogFilters from "../components/Catalog/CatalogFilters.vue";
import ProductTile from "../components/Catalog/ProductTile.vue";
import { listProducts } from "../api/productsApi";
import { listCategories } from "../api/categoryApi";

const FILTER_KEYS = ["q", "category", "brand", "min_price", "max_price", "multi", "sort"];

const route = useRoute();
const router = useRouter();
const items = ref([]);
const total = ref(0);
const pageSize = ref(24);
const loading = ref(true);
const error = ref("");
const categories = ref([]);

// Les filtres et la page vivent dans l'URL : lien partageable, retour arriere correct.
const filters = computed(() =>
  Object.fromEntries(FILTER_KEYS.map((key) => [key, route.query[key] ?? ""]))
);
const page = computed(() => Math.max(1, Number(route.query.page) || 1));
const lastPage = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)));

/** Query sans valeurs vides ; un changement de filtre repart de la page 1 (page absente). */
function applyFilters(next) {
  const query = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== ""));
  router.push({ query });
}

function goToPage(n) {
  router.push({ query: { ...route.query, page: n > 1 ? String(n) : undefined } });
}

async function load() {
  loading.value = true;
  error.value = "";
  try {
    const result = await listProducts({ ...filters.value, page: page.value });
    items.value = result.items;
    total.value = result.total;
    pageSize.value = result.page_size;
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

watch(() => route.query, load);
onMounted(async () => {
  load();
  try {
    categories.value = (await listCategories()).filter((c) => !c.parent_id);
  } catch {
    categories.value = []; // sans pastilles, la liste reste utilisable
  }
});
</script>
