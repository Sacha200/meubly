<template>
  <section v-if="items.length" aria-labelledby="similar-title">
    <h2 id="similar-title" class="mb-4 text-xl font-semibold text-gray-900 dark:text-white">
      Dans le même style
    </h2>
    <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
      <ProductTile v-for="item in items" :key="item.product_id" :product="item" />
    </div>
  </section>
</template>

<script setup>
import { ref, watch } from "vue";
import { listProducts } from "../../api/productsApi";
import ProductTile from "../Catalog/ProductTile.vue";

const props = defineProps({
  productId: { type: String, required: true },
  categoryId: { type: String, default: null },
});

const items = ref([]);

watch(
  () => [props.productId, props.categoryId],
  async () => {
    items.value = [];
    if (!props.categoryId) return;
    try {
      const { items: found } = await listProducts({ category: props.categoryId, page_size: 5 });
      items.value = found.filter((p) => p.product_id !== props.productId).slice(0, 4);
    } catch {
      // Bloc secondaire : en cas d'erreur, il ne s'affiche pas.
    }
  },
  { immediate: true }
);
</script>
