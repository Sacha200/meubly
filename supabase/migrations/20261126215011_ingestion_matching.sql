-- Phase 3, tache 4 (spec 6.4) : meubles proches d'un article sans EAN, pour la file de rapprochement.
-- L'index unique partner_product (partner_id, external_id) existe deja (baseline). Idempotent.

CREATE OR REPLACE FUNCTION public.find_similar_furniture(p_brand text, p_title text)
RETURNS TABLE (furniture_id uuid, score real)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    SELECT f.furniture_id, extensions.similarity(f.title, p_title) AS score
    FROM public.furniture f
    WHERE lower(f.brand) = lower(p_brand)
        AND extensions.similarity(f.title, p_title) >= 0.6
    ORDER BY score DESC
    LIMIT 3
$$;

COMMENT ON FUNCTION public.find_similar_furniture(text, text) IS
    'Au plus 3 meubles de meme marque au titre proche (trigrammes >= 0.6), meilleurs d''abord';

REVOKE EXECUTE ON FUNCTION public.find_similar_furniture(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_similar_furniture(text, text) TO service_role;

NOTIFY pgrst, 'reload schema';
