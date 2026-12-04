<template>
  <span
    class="inline-flex items-center gap-2"
    translate="no"
    :aria-label="compact ? 'Prixoli' : null"
    :role="compact ? 'img' : null"
  >
    <svg :width="size" :height="size" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" class="fill-primary-500" />
      <path
        d="M9 8h8.2a2 2 0 0 1 1.4.6l5.8 5.8a2 2 0 0 1 0 2.8l-6.4 6.4a2 2 0 0 1-2.8 0L9.6 18A2 2 0 0 1 9 16.6V8Z"
        class="fill-white"
      />
      <circle cx="13" cy="12" r="1.7" class="fill-primary-500" />
    </svg>
    <span v-if="!compact" class="font-bold text-gray-900 dark:text-white"
      >Prix<span class="text-primary-500 dark:text-primary-400">oli</span></span
    >
  </span>
</template>

<script setup>
defineProps({
  /** Logo seul (etiquette), sans le mot : il porte alors le nom accessible. */
  compact: { type: Boolean, default: false },
  size: { type: Number, default: 30 },
});
</script>
