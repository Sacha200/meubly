<template>
  <div class="min-h-screen bg-gray-50">
    <div class="bg-white shadow-sm border-b">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <h1 class="text-2xl font-bold text-gray-900">Flux</h1>
        <p class="mt-1 text-sm text-gray-500">
          Collecte des catalogues marchands et rapprochements à décider.
        </p>
      </div>
    </div>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <p v-if="errorMessage" role="alert" class="text-sm text-red-700">{{ errorMessage }}</p>
      <p v-if="loading" class="py-12 text-center text-gray-500" aria-live="polite">Chargement...</p>

      <template v-else>
        <section aria-labelledby="flux-partners">
          <h2 id="flux-partners" class="text-lg font-semibold text-gray-900 mb-3">Marchands</h2>
          <p class="mb-3 text-sm text-gray-700">
            {{ uncategorizedCount }} meubles sans catégorie (rangés dans « Autres »).
          </p>
          <div class="bg-white shadow sm:rounded-md overflow-x-auto">
            <table class="min-w-full divide-y divide-gray-200 text-sm">
              <caption class="sr-only">
                État de la collecte par marchand
              </caption>
              <thead class="bg-gray-50 text-left text-xs font-medium text-gray-600">
                <tr>
                  <th scope="col" class="px-4 py-3">Marchand</th>
                  <th scope="col" class="px-4 py-3">Dernière collecte</th>
                  <th scope="col" class="px-4 py-3">Statut</th>
                  <th scope="col" class="px-4 py-3 text-right">Offres actives</th>
                  <th scope="col" class="px-4 py-3 text-right">Offres périmées</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-200">
                <tr v-for="partner in partners" :key="partner.partner_id">
                  <td class="px-4 py-3 text-gray-900">
                    {{ partner.partner_name }}
                    <span v-if="!partner.is_active" class="text-gray-500">(inactif)</span>
                  </td>
                  <td class="px-4 py-3 text-gray-700">{{ formatDate(partner.last_run_at) }}</td>
                  <td class="px-4 py-3" :class="statusClass(partner.last_run_status)">
                    {{ statusLabel(partner.last_run_status) }}
                  </td>
                  <td class="px-4 py-3 text-right">{{ partner.active_offers }}</td>
                  <td class="px-4 py-3 text-right">{{ partner.stale_offers }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="flux-candidates">
          <h2 id="flux-candidates" class="text-lg font-semibold text-gray-900 mb-3">
            Rapprochements à décider ({{ groups.length }} fiches)
          </h2>
          <p v-if="groups.length === 0" class="text-sm text-gray-600">
            Aucun rapprochement en attente.
          </p>
          <template v-else>
            <ul class="space-y-3">
              <li
                v-for="group in pagedGroups"
                :key="group.partner_product_id"
                class="bg-white shadow sm:rounded-md p-4"
              >
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p class="text-xs text-gray-500">{{ group.partner_name }}</p>
                    <a
                      :href="group.external_url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="text-sm text-gray-900 underline"
                      >{{ group.external_title }}</a
                    >
                    <p class="text-sm text-gray-700">
                      <span v-if="group.variant_label">{{ group.variant_label }} · </span
                      >{{ formatPrice(group.price) }}
                    </p>
                  </div>
                  <button
                    type="button"
                    :disabled="busyId === group.partner_product_id"
                    class="px-3 py-1.5 rounded-md bg-gray-200 text-gray-800 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-gray-400"
                    @click="rejectAll(group)"
                  >
                    Aucune ne correspond <span class="sr-only">{{ group.external_title }}</span>
                  </button>
                </div>
                <ul class="mt-3 divide-y divide-gray-100 border-t border-gray-100">
                  <li
                    v-for="candidate in group.proposals"
                    :key="candidate.match_candidate_id"
                    class="flex items-center gap-3 py-2"
                  >
                    <img
                      v-if="candidate.furniture_cover_url"
                      :src="candidate.furniture_cover_url"
                      alt=""
                      class="w-12 h-12 object-cover rounded"
                    />
                    <div class="flex-1">
                      <p class="text-sm text-gray-900">{{ candidate.furniture_title }}</p>
                      <p class="text-xs text-gray-500">score {{ candidate.score }}</p>
                    </div>
                    <button
                      type="button"
                      :disabled="busyId === group.partner_product_id"
                      class="px-3 py-1.5 rounded-md text-white bg-primary-500 hover:opacity-90 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                      @click="accept(group, candidate)"
                    >
                      Accepter <span class="sr-only">{{ candidate.furniture_title }}</span>
                    </button>
                  </li>
                </ul>
              </li>
            </ul>
            <nav
              v-if="pageCount > 1"
              aria-label="Pagination des rapprochements"
              class="mt-4 flex items-center justify-center gap-4 text-sm"
            >
              <button
                type="button"
                :disabled="page === 1"
                class="px-3 py-1.5 rounded-md border border-gray-300 disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-primary-500"
                @click="page--"
              >
                Fiches précédentes
              </button>
              <span class="tabular-nums">Page {{ page }} sur {{ pageCount }}</span>
              <button
                type="button"
                :disabled="page === pageCount"
                class="px-3 py-1.5 rounded-md border border-gray-300 disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-primary-500"
                @click="page++"
              >
                Fiches suivantes
              </button>
            </nav>
          </template>
        </section>

        <section aria-labelledby="flux-runs">
          <h2 id="flux-runs" class="text-lg font-semibold text-gray-900 mb-3">
            Dernières collectes
          </h2>
          <ul class="bg-white shadow sm:rounded-md divide-y divide-gray-200 text-sm">
            <li v-for="run in runs" :key="run.ingestion_run_id" class="px-4 py-3">
              <details>
                <summary class="cursor-pointer">
                  {{ run.partner_name }} · {{ formatDate(run.started_at) }} ·
                  <span :class="statusClass(run.status)">{{ statusLabel(run.status) }}</span>
                  · {{ run.seen_count }} vus, {{ run.created_count }} créés,
                  {{ run.updated_count }} mis à jour, {{ run.error_count }} erreurs
                </summary>
                <ul v-if="run.errors?.length" class="mt-2 ml-4 list-disc text-gray-700">
                  <li v-for="(error, i) in run.errors" :key="i">
                    {{ error.externalId ? `${error.externalId} : ` : "" }}{{ error.message }}
                  </li>
                </ul>
                <p v-else class="mt-2 ml-4 text-gray-600">Aucune erreur.</p>
              </details>
            </li>
          </ul>
        </section>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import {
  acceptMatchCandidate,
  getIngestionSummary,
  listIngestionRuns,
  listMatchCandidates,
  rejectMatchCandidate,
} from "../../../api/ingestionAdminApi";

const loading = ref(true);
const errorMessage = ref("");
const partners = ref([]);
const uncategorizedCount = ref(0);
const runs = ref([]);
const candidates = ref([]);
const busyId = ref(null);

const STATUS = {
  succeeded: ["Réussie", "text-green-700"],
  partial: ["Partielle", "text-amber-700"],
  failed: ["Échouée", "text-red-700"],
  running: ["En cours", "text-gray-700"],
};
const statusLabel = (status) => STATUS[status]?.[0] ?? "Jamais lancée";
const statusClass = (status) => STATUS[status]?.[1] ?? "text-gray-600";

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "-";
const formatPrice = (price) =>
  price == null
    ? "-"
    : new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(price);

onMounted(async () => {
  try {
    const [summary, runList, candidateList] = await Promise.all([
      getIngestionSummary(),
      listIngestionRuns(),
      listMatchCandidates(),
    ]);
    partners.value = summary.partners;
    uncategorizedCount.value = summary.uncategorized_count;
    runs.value = runList;
    candidates.value = candidateList;
  } catch (error) {
    errorMessage.value = error.message;
  } finally {
    loading.value = false;
  }
});

const PAGE_SIZE = 10;
const page = ref(1);

/** Une entree par fiche marchande ; l'API renvoie une ligne par meuble propose. */
const groups = computed(() => {
  const byProduct = new Map();
  for (const candidate of candidates.value) {
    const key = candidate.partner_product_id;
    if (!byProduct.has(key)) byProduct.set(key, { ...candidate, proposals: [] });
    byProduct.get(key).proposals.push(candidate);
  }
  return [...byProduct.values()];
});
const pageCount = computed(() => Math.max(1, Math.ceil(groups.value.length / PAGE_SIZE)));
const pagedGroups = computed(() => {
  const current = Math.min(page.value, pageCount.value);
  return groups.value.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
});

/** Retire la fiche une fois le back a jour ; reste sur une page existante. */
function dropGroup(group) {
  candidates.value = candidates.value.filter(
    (c) => c.partner_product_id !== group.partner_product_id
  );
  page.value = Math.min(page.value, pageCount.value);
}

/** Lance `work` ; la fiche ne disparait qu'apres la reponse du back. */
async function decideGroup(group, work) {
  errorMessage.value = "";
  busyId.value = group.partner_product_id;
  try {
    await work();
    dropGroup(group);
  } catch (error) {
    errorMessage.value = `${group.external_title} : ${error.message}`;
  } finally {
    busyId.value = null;
  }
}

// Le back refuse lui-meme les autres propositions de la fiche acceptee.
const accept = (group, candidate) =>
  decideGroup(group, () => acceptMatchCandidate(candidate.match_candidate_id));

// Sequentiel : un echec s'arrete, la fiche reste et les propositions restantes aussi.
const rejectAll = (group) =>
  decideGroup(group, async () => {
    for (const candidate of group.proposals) {
      await rejectMatchCandidate(candidate.match_candidate_id);
    }
  });
</script>
