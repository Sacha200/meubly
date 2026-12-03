import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    setupFiles: ["./tests/setup.js"],
    // shortcut: importer app.js dans chaque fichier depasse 5 s sous charge (Windows) ; a revoir si la suite ralentit encore
    testTimeout: 15000,
    hookTimeout: 15000,
    exclude: ["node_modules/**", "tests/db/**"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: [
        "node_modules/",
        "tests/",
        "**/*.config.js",
        "**/*.config.ts",
        "dist/",
        "scripts/",
        "coverage/",
      ],
    },
  },
});
