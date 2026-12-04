import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "../stores/authStore.js";
import HomeView from "../views/HomeView.vue";
import ResultatRechercheView from "../views/ResultatRechercheView.vue";
import ProductDetailView from "../views/ProductDetailView.vue";
import RegisterPage from "../views/RegisterPage.vue";
import LogoutView from "../views/LogoutView.vue";
import FavoritesView from "../views/FavoritesView.vue";
import LoginPage from "../views/LoginPage.vue";
import AdminFurnituresView from "../views/Admin/furnitures/listView.vue";
import AdminUpdateFurnitureView from "../views/Admin/furnitures/updateView.vue";
import SupabaseAuthCallbackView from "../views/SupabaseAuthCallbackView.vue";
import VerifyEmailCodeView from "../views/VerifyEmailCodeView.vue";
import ResetPasswordView from "../views/ResetPasswordView.vue";

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/", name: "Home", component: HomeView },
    { path: "/resultat-recherche", name: "ResultatRecherche", component: ResultatRechercheView },
    { path: "/product-detail/:id", name: "ProductDetail", component: ProductDetailView },
    { path: "/login", name: "Login", component: LoginPage },
    { path: "/logout", name: "Logout", component: LogoutView },
    { path: "/favoris", name: "Favorites", component: FavoritesView },
    { path: "/register", name: "Register", component: RegisterPage },
    { path: "/auth/callback", name: "AuthCallback", component: SupabaseAuthCallbackView },
    // Doit rester egal a RESET_PASSWORD_PATH (src/api/authApi.js), cible du lien envoye par email
    { path: "/reinitialiser-mot-de-passe", name: "ResetPassword", component: ResetPasswordView },
    { path: "/verify-email", name: "VerifyEmail", component: VerifyEmailCodeView },

    // Catalogue phase 3 (non lie dans la navigation avant la bascule)
    {
      path: "/produits",
      name: "Products",
      component: () => import("../views/ProductListView.vue"),
    },
    {
      path: "/a-propos-des-prix",
      name: "AboutPrices",
      component: () => import("../views/AboutPricesView.vue"),
    },
    {
      path: "/produit/:productId",
      name: "Product",
      component: () => import("../views/ProductView.vue"),
    },

    // Routes d'administration - Utilisateurs
    {
      path: "/admin/users",
      name: "AdminUsers",
      meta: { roles: ["ADMIN"] },
      component: () => import("../views/Admin/user/listView.vue"),
    },

    // Routes d'administration - Fournisseurs
    {
      path: "/admin/providers",
      name: "AdminProviders",
      meta: { roles: ["ADMIN"] },
      component: () => import("../views/Admin/provider/listView.vue"),
    },
    {
      path: "/admin/providers/create",
      name: "AdminProviderCreate",
      meta: { roles: ["ADMIN"] },
      component: () => import("../views/Admin/provider/createView.vue"),
    },
    {
      path: "/admin/providers/:id/edit",
      name: "AdminProviderUpdate",
      meta: { roles: ["ADMIN"] },
      component: () => import("../views/Admin/provider/updateView.vue"),
    },

    // Routes d'administration - Flux (collecte des marchands)
    {
      path: "/admin/flux",
      name: "AdminFlux",
      meta: { roles: ["ADMIN"] },
      component: () => import("../views/Admin/flux/listView.vue"),
    },

    // Routes d'administration - Meubles (existantes)
    {
      path: "/admin/furnitures",
      name: "AdminFurnitures",
      meta: { roles: ["ADMIN"] },
      component: AdminFurnituresView,
    },
    {
      path: "/admin/furnitures/:id",
      name: "AdminUpdateFurniture",
      meta: { roles: ["ADMIN"] },
      component: AdminUpdateFurnitureView,
    },
  ],
});

router.beforeEach((to, _from, next) => {
  if (!to.meta.roles) return next();

  const authStore = useAuthStore();
  authStore._loadRole();

  if (authStore.role && Array.isArray(to.meta.roles) && to.meta.roles.includes(authStore.role)) {
    next();
  } else {
    next("/");
  }
});

export default router;
