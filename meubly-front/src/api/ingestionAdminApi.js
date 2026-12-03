import API_BASE from "./apiBase";
import { authFetch } from "./authHeaders";

// Supervision de la collecte : routes admin du back (tache 8 de la phase 3).

export const listIngestionRuns = (limit = 50) =>
  authFetch(`${API_BASE}/admin/ingestion-runs?limit=${limit}`);

export const getIngestionSummary = () => authFetch(`${API_BASE}/admin/ingestion-summary`);

export const listMatchCandidates = (status = "pending") =>
  authFetch(`${API_BASE}/admin/match-candidates?status=${status}`);

export const acceptMatchCandidate = (id) =>
  authFetch(`${API_BASE}/admin/match-candidates/${id}/accept`, { method: "POST" });

export const rejectMatchCandidate = (id) =>
  authFetch(`${API_BASE}/admin/match-candidates/${id}/reject`, { method: "POST" });
