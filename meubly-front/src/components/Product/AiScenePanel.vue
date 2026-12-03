<template>
  <div class="grid gap-4 md:grid-cols-2">
    <div>
      <label
        for="ai-scene-prompt"
        class="block text-sm font-medium text-gray-900 dark:text-gray-100"
      >
        Décrivez votre intérieur
      </label>
      <textarea
        id="ai-scene-prompt"
        v-model="prompt"
        rows="3"
        class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 dark:border-gray-600 dark:bg-neutral-800 dark:text-gray-100"
        placeholder="Style, couleurs, matières…"
        :disabled="loading"
      />
      <button
        type="button"
        class="mt-3 rounded-md bg-primary-500 px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
        :disabled="loading || !prompt"
        @click="generate"
      >
        {{ loading ? "Génération en cours…" : "Générer la mise en scène" }}
      </button>
      <p class="mt-2 text-xs text-gray-600 dark:text-gray-300">
        Environ 20 secondes · réservé aux comptes connectés
      </p>
      <p v-if="error" role="alert" class="mt-2 text-sm text-red-700 dark:text-red-400">
        {{ error }}
      </p>
    </div>
    <div
      class="flex min-h-48 items-center justify-center overflow-hidden rounded-lg bg-gray-100 text-center text-sm text-gray-600 dark:bg-neutral-800 dark:text-gray-300"
      aria-live="polite"
    >
      <a v-if="image" :href="image" target="_blank" rel="noopener">
        <img :src="image" alt="Mise en scène générée du meuble" class="w-full" />
      </a>
      <span v-else class="p-6">L’image générée apparaît ici</span>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from "vue";
import { useFurnitureStore } from "../../stores/furnitureStore";

const props = defineProps({
  /** Variante mise en scene ; l'appel d'API est celui de l'ancienne fiche. */
  furnitureId: { type: String, required: true },
});

const store = useFurnitureStore();
const prompt = ref("");
const loading = ref(false);
const error = ref("");
const image = ref(null);

watch(
  () => props.furnitureId,
  () => {
    image.value = null;
    error.value = "";
  }
);

async function generate() {
  loading.value = true;
  error.value = "";
  try {
    image.value = (await store.generateLifestyleImage(props.furnitureId, prompt.value)).url;
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
</script>
