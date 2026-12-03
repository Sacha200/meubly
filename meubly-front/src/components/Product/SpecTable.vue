<template>
  <table class="w-full text-sm">
    <tbody class="divide-y divide-gray-200 dark:divide-gray-700">
      <tr v-for="[label, value] in rows" :key="label">
        <th
          scope="row"
          class="w-1/3 py-2 pr-4 text-left font-normal text-gray-600 dark:text-gray-300"
        >
          {{ label }}
        </th>
        <td class="py-2 text-gray-900 dark:text-gray-100">{{ value }}</td>
      </tr>
    </tbody>
  </table>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
  product: { type: Object, required: true },
  variant: { type: Object, default: null },
});

const dimensions = (v) => {
  const parts = [v?.size_width, v?.size_height, v?.size_depth];
  return parts.some((n) => n != null)
    ? `${parts.map((n) => n ?? "?").join(" × ")} cm (l × h × p)`
    : null;
};

/** Lignes fixes puis attributs libres ; une ligne sans valeur n'est pas affichee. */
const rows = computed(() =>
  [
    ["Marque", props.product.brand],
    ["Designer", props.product.designer],
    ["Dimensions", dimensions(props.variant)],
    ["Poids", props.variant?.weight_kg != null ? `${props.variant.weight_kg} kg` : null],
    ["EAN", props.variant?.gtin],
    ...Object.entries(props.variant?.attributes ?? {}),
  ].filter(([, value]) => value != null && value !== "")
);
</script>
