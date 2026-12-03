<template>
  <form class="flex flex-col gap-4" role="search" @submit.prevent="emitText">
    <div class="flex flex-wrap items-end gap-3">
      <div class="flex-1 min-w-[12rem]">
        <label
          for="catalog-q"
          class="mb-1 block text-sm font-medium text-gray-900 dark:text-gray-100"
          >Rechercher</label
        >
        <input
          id="catalog-q"
          v-model.trim="text.q"
          type="search"
          maxlength="100"
          placeholder="Chaise, lampe, HAY…"
          class="w-full rounded-full border-0 bg-gray-100 px-4 py-2 text-gray-900 dark:bg-neutral-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
          @change="emitText"
        />
      </div>
      <div>
        <label
          for="catalog-min"
          class="mb-1 block text-sm font-medium text-gray-900 dark:text-gray-100"
          >Prix min (€)</label
        >
        <input
          id="catalog-min"
          v-model="text.min_price"
          type="number"
          min="0"
          inputmode="numeric"
          class="w-28 rounded-md border border-gray-200 px-3 py-2 text-gray-900 dark:border-gray-700 dark:bg-neutral-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
          @change="emitText"
        />
      </div>
      <div>
        <label
          for="catalog-max"
          class="mb-1 block text-sm font-medium text-gray-900 dark:text-gray-100"
          >Prix max (€)</label
        >
        <input
          id="catalog-max"
          v-model="text.max_price"
          type="number"
          min="0"
          inputmode="numeric"
          class="w-28 rounded-md border border-gray-200 px-3 py-2 text-gray-900 dark:border-gray-700 dark:bg-neutral-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
          @change="emitText"
        />
      </div>
      <div>
        <label
          for="catalog-sort"
          class="mb-1 block text-sm font-medium text-gray-900 dark:text-gray-100"
          >Trier</label
        >
        <select
          id="catalog-sort"
          :value="modelValue.sort || 'gap_desc'"
          class="rounded-md border border-gray-200 bg-white px-3 py-2 text-gray-900 dark:border-gray-700 dark:bg-neutral-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
          @change="update({ sort: $event.target.value })"
        >
          <option value="gap_desc">Plus grosse économie</option>
          <option value="price_asc">Prix croissant</option>
          <option value="price_desc">Prix décroissant</option>
          <option value="newest">Nouveautés</option>
        </select>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <button
        v-for="category in [{ category_id: '', label: 'Tous' }, ...categories]"
        :key="category.category_id"
        type="button"
        :aria-pressed="(modelValue.category || '') === category.category_id"
        class="rounded-full border px-3.5 py-1.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        :class="
          (modelValue.category || '') === category.category_id
            ? 'border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900'
            : 'border-gray-200 bg-white text-gray-700 hover:border-gray-900 dark:border-gray-700 dark:bg-neutral-800 dark:text-gray-200 dark:hover:border-gray-300'
        "
        @click="update({ category: category.category_id })"
      >
        {{ category.label }}
      </button>
      <label class="ml-auto flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
        <input
          type="checkbox"
          :checked="modelValue.multi === 'true'"
          class="h-4 w-4 focus:ring-2 focus:ring-primary-500"
          @change="update({ multi: $event.target.checked ? 'true' : '' })"
        />
        Vendus par 2 marchands ou plus
      </label>
    </div>
  </form>
</template>

<script setup>
import { reactive, watch } from "vue";

const props = defineProps({
  /** `{ q, category, brand, min_price, max_price, multi, sort }`, en texte comme dans l'URL. */
  modelValue: { type: Object, required: true },
  /** Categories proposees en pastilles (racines du catalogue). */
  categories: { type: Array, default: () => [] },
});
const emit = defineEmits(["update:modelValue"]);

// Champs saisis : envoyes a la validation (Entree ou sortie du champ), pas a chaque touche.
const text = reactive({ q: "", min_price: "", max_price: "" });
watch(
  () => props.modelValue,
  (value) => {
    text.q = value.q ?? "";
    text.min_price = value.min_price ?? "";
    text.max_price = value.max_price ?? "";
  },
  { immediate: true }
);

const update = (patch) => emit("update:modelValue", { ...props.modelValue, ...patch });
const emitText = () =>
  update({
    q: text.q,
    min_price: String(text.min_price ?? ""),
    max_price: String(text.max_price ?? ""),
  });
</script>
