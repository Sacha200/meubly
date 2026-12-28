import { defineConfig } from "vitest/config";
import vue from "@vitejs/plugin-vue";
import { resolve } from "path";

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.js"],
    // Vitest 4 : restoreAllMocks ne vide plus l'historique des vi.fn (dont le fetch de setup.js).
    clearMocks: true,
    // Premier test de chaque fichier : import des vues lent quand la stack Docker tourne.
    testTimeout: 15000,
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: ["node_modules/", "tests/", "**/*.config.js", "**/*.config.ts", "dist/", "cypress/"],
    },
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
});
