import API_BASE from "./apiBase";
import { getFurnitures } from "./furnituresApi";

/** Toutes les categories (`category_id, label, cover_url, parent_id`). */
export async function listCategories() {
  const response = await fetch(`${API_BASE}/categories`);
  if (!response.ok) throw new Error(`Erreur HTTP: ${response.status}`);
  return response.json();
}

// Fonction pour récupérer les meubles par catégorie
export async function getFurnituresByCategory(categoryId, opts = {}) {
  const { page = 1, limit = 12, sort = "created_at:desc" } = opts;
  return getFurnitures({ categoryId, page, limit, sort });
}
