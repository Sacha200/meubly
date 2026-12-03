-- Phase 3, tache 6 : resume d'un produit pour la liste (prix mini, ecart, marchands, variantes).
-- Seules les offres actives comptent ; un produit sans offre active n'apparait pas.
-- security_invoker : la vue applique le RLS de l'appelant (offres actives pour anon). Idempotent.

CREATE OR REPLACE VIEW public.product_summary
WITH (security_invoker = true) AS
WITH active AS (
  SELECT f.product_id, f.furniture_id, o.partner_id, o.price
  FROM public.offer o
  JOIN public.furniture f ON f.furniture_id = o.furniture_id
  WHERE o.status = 'active' AND f.product_id IS NOT NULL
),
variants AS (
  -- Ecart entre l'offre la plus chere et la moins chere d'une meme variante
  SELECT product_id, furniture_id, max(price) - min(price) AS gap
  FROM active
  GROUP BY product_id, furniture_id
)
SELECT
  p.product_id,
  p.brand,
  p.title,
  p.cover_url,
  p.created_at,
  a.min_price,
  v.best_gap,
  a.nb_partners,
  v.nb_variants,
  coalesce(c.category_ids, '{}'::uuid[]) AS category_ids
FROM public.product p
JOIN (
  SELECT product_id, min(price) AS min_price, count(DISTINCT partner_id)::int AS nb_partners
  FROM active
  GROUP BY product_id
) a ON a.product_id = p.product_id
JOIN (
  SELECT product_id, max(gap) AS best_gap, count(*)::int AS nb_variants
  FROM variants
  GROUP BY product_id
) v ON v.product_id = p.product_id
LEFT JOIN (
  SELECT f.product_id, array_agg(DISTINCT fc.category_id) AS category_ids
  FROM public.furniture_category fc
  JOIN public.furniture f ON f.furniture_id = fc.furniture_id
  WHERE f.product_id IS NOT NULL
  GROUP BY f.product_id
) c ON c.product_id = p.product_id;

COMMENT ON VIEW public.product_summary IS 'Produits ayant au moins une offre active, avec prix mini, plus grand ecart par variante et nombre de marchands';

REVOKE ALL ON public.product_summary FROM anon, authenticated;
GRANT SELECT ON public.product_summary TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
