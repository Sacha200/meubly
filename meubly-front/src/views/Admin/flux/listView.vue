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
            Rapprochements à décider ({{ candidates.length }})
          </h2>
          <p v-if="candidates.length === 0" class="text-sm text-gray-600">
            Aucun rapprochement en attente.
          </p>
          <ul v-else class="space-y-3">
            <li
              v-for="candidate in candidates"
              :key="candidate.match_candidate_id"
              class="bg-white shadow sm:rounded-md p-4 grid gap-4 md:grid-cols-[1fr_1fr_auto] items-center"
            >
              <div>
                <p class="text-xs text-gray-500">{{ candidate.partner_name }}</p>
                <a
                  :href="candidate.external_url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-sm text-gray-900 underline"
                  >{{ candidate.external_title }}</a
                >
                <p class="text-sm text-gray-700">{{ formatPrice(candidate.price) }}</p>
              </div>
              <div class="flex items-center gap-3">
                <img
                  v-if="candidate.furniture_cover_url"
                  :src="candidate.furniture_cover_url"
                  alt=""
                  class="w-14 h-14 object-cover rounded"
                />
                <div>
                  <p class="text-xs text-gray-500">Meuble proposé · score {{ candidate.score }}</p>
                  <p class="text-sm text-gray-900">{{ candidate.furniture_title }}</p>
                </div>
              </div>
              <div class="flex gap-2 justify-end">
                <button
                  type="button"
                  :disabled="busyId === candidate.match_candidate_id"
                  class="px-3 py-1.5 rounded-md text-white bg-primary-500 hover:opacity-90 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                  @click="decide(candidate, 'accept')"
                >
                  Accepter <span class="sr-only">{{ candidate.external_title }}</span>
                </button>
                <button
                  type="button"
                  :disabled="busyId === candidate.match_candidate_id"
                  class="px-3 py-1.5 rounded-md bg-gray-200 text-gray-800 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-gray-400"
                  @click="decide(candidate, 'reject')"
                >
                  Refuser <span class="sr-only">{{ candidate.external_title }}</span>
                </button>
              </div>
            </li>
          </ul>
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
import { onMounted, ref } from "vue";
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

/** Accepte ou refuse ; la ligne ne disparait qu'apres la reponse du back. */
async function decide(candidate, action) {
  errorMessage.value = "";
  busyId.value = candidate.match_candidate_id;
  try {
    const call = action === "accept" ? acceptMatchCandidate : rejectMatchCandidate;
    await call(candidate.match_candidate_id);
    candidates.value = candidates.value.filter(
      (c) => c.match_candidate_id !== candidate.match_candidate_id
    );
  } catch (error) {
    errorMessage.value = `${candidate.external_title} : ${error.message}`;
  } finally {
    busyId.value = null;
  }
}
</script>
