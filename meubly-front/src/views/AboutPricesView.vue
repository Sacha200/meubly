<template>
  <div>
    <AppHeader />
    <main class="mx-auto max-w-prose px-4 py-12 text-gray-800 dark:text-gray-200">
      <h1 class="text-3xl font-semibold text-gray-900 dark:text-white">À propos de nos prix</h1>
      <p class="mt-3 text-gray-600 dark:text-gray-300">
        Prixoli compare le prix d’un même meuble chez plusieurs boutiques. Voici comment nous
        obtenons ces prix.
      </p>

      <h2 class="mt-10 text-xl font-semibold text-gray-900 dark:text-white">
        D’où viennent les prix
      </h2>
      <p class="mt-2 leading-relaxed">
        Nous relevons automatiquement les prix affichés publiquement sur les sites des marchands.
        Notre robot s’identifie sous le nom <code>PrixoliBot</code>, respecte les règles
        <code>robots.txt</code> de chaque site et espace ses visites (une page toutes les deux
        secondes au plus). Nous ne collectons aucune donnée personnelle.
      </p>

      <h2 class="mt-8 text-xl font-semibold text-gray-900 dark:text-white">À quelle fréquence</h2>
      <p class="mt-2 leading-relaxed">
        Les prix sont relevés chaque jour. Chaque offre indique depuis combien de temps son prix a
        été vérifié. Une offre qui n’a pas pu être vérifiée depuis plus de trois jours est retirée
        de la comparaison. Le prix qui fait foi reste celui affiché par le marchand au moment de
        votre achat.
      </p>

      <h2 class="mt-8 text-xl font-semibold text-gray-900 dark:text-white">
        Comment les offres sont classées
      </h2>
      <p class="mt-2 leading-relaxed">
        Les offres sont classées du prix le plus bas au plus élevé, livraison comprise quand elle
        est connue. Aucun marchand ne paie pour être mis en avant. À ce jour, aucun de nos liens
        n’est affilié : si cela change, ces liens seront signalés et n’influenceront ni le prix ni
        l’ordre.
      </p>

      <h2 class="mt-8 text-xl font-semibold text-gray-900 dark:text-white">
        Vous êtes un marchand ?
      </h2>
      <p class="mt-2 leading-relaxed">
        Notre robot de collecte se présente sous le nom <code>PrixoliBot</code> et respecte votre
        fichier <code>robots.txt</code> : pour que nous cessions de collecter vos produits,
        bloquez-y <code>PrixoliBot</code>. Une adresse de contact dédiée aux marchands sera bientôt
        publiée sur cette page.
      </p>
    </main>
    <AppFooter />
  </div>
</template>

<script setup>
import AppHeader from "../components/AppHeader.vue";
import AppFooter from "../components/AppFooter.vue";
</script>
