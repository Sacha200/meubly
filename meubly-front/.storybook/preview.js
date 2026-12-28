import { definePreview, setup } from "@storybook/vue3-vite";
import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import { createPinia } from "pinia";
import PrimeVue from "primevue/config";
import Paginator from "primevue/paginator";
import ToastService from "primevue/toastservice";
import { watch } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { useThemeStore } from "../src/stores/themeStore.js";
import "../src/style.css";

const emptyRoute = { render: () => null };

setup(async (app) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: emptyRoute },
      { path: "/produit/:productId", component: emptyRoute },
    ],
  });

  app.use(createPinia());
  app.use(router);
  app.use(ToastService);
  app.use(PrimeVue, {});
  // eslint-disable-next-line vue/multi-word-component-names
  app.component("Paginator", Paginator);
  await router.push("/");
});

export default definePreview({
  addons: [addonA11y(), addonDocs()],
  globalTypes: {
    theme: {
      description: "Thème du catalogue",
      toolbar: { icon: "circlehollow", items: ["light", "dark"], dynamicTitle: true },
    },
  },
  initialGlobals: { theme: "light" },
  decorators: [
    (story, context) => ({
      components: { Story: story() },
      setup() {
        const theme = useThemeStore();

        watch(
          () => context.globals.theme,
          (mode) => {
            theme.isDarkMode = mode === "dark";
            theme.applyTheme();
          },
          { immediate: true }
        );
      },
      template: "<Story />",
    }),
  ],
  parameters: {
    a11y: { test: "todo" },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
});
