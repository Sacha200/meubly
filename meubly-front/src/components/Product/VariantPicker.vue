<template>
  <div v-if="variants.length > 1" class="mt-4">
    <label for="variant-picker" class="block text-sm text-gray-700 dark:text-gray-300">
      Variante
    </label>
    <select
      id="variant-picker"
      :value="modelValue"
      class="mt-1 w-full max-w-sm rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:border-gray-600 dark:bg-neutral-800 dark:text-gray-100"
      @change="emit('update:modelValue', $event.target.value)"
    >
      <option
        v-for="(variant, i) in variants"
        :key="variant.furniture_id"
        :value="variant.furniture_id"
      >
        {{ variant.variant_label || `Variante ${i + 1}`
        }}{{
          variant.cached_min_price != null
            ? ` · dès ${formatPrice(variant.cached_min_price)}`
            : " · sans offre"
        }}
      </option>
    </select>
  </div>
</template>

<script setup>
import { formatPrice } from "./format";

defineProps({
  variants: { type: Array, required: true },
  /** `furniture_id` de la variante affichee. */
  modelValue: { type: String, default: null },
});
const emit = defineEmits(["update:modelValue"]);
</script>
