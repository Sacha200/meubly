-- Phase 3 : retrait du catalogue IKEA et rattachement obligatoire des variantes.
-- Idempotent.

-- Les clics et l'historique des prix suivent les offres en cascade.
DELETE FROM public.offer
WHERE partner_id = '8d2e3d7c-1f4a-4a2c-8c3f-0b9cf7f8e2a1';

DELETE FROM public.furniture
WHERE product_id IS NULL;

-- Partenaire IKEA : ses fiches partner_product et offres partent en cascade,
-- ses executions d'ingestion (FK sans cascade) sont retirees avant.
DELETE FROM public.ingestion_run WHERE partner_id = '8d2e3d7c-1f4a-4a2c-8c3f-0b9cf7f8e2a1';
DELETE FROM public.partner WHERE partner_id = '8d2e3d7c-1f4a-4a2c-8c3f-0b9cf7f8e2a1';

-- Garder les 11 racines du catalogue (migration product_variants, section 6), les categories
-- utilisees et leurs ancetres. Les categories IKEA sont aussi des racines : un simple
-- "parent_id IS NULL" les garderait vides.
-- La FK parent_id (NO ACTION) est verifiee apres le DELETE complet.
WITH RECURSIVE categories_a_garder AS (
  SELECT c.category_id, c.parent_id
  FROM public.category c
  WHERE (c.parent_id IS NULL AND c.label IN (
       'Salon', 'Chambre', 'Bureau', 'Cuisine et salle a manger', 'Salle de bain',
       'Jardin et exterieur', 'Luminaires', 'Decoration', 'Rangement', 'Enfant', 'Autres'
     ))
     OR EXISTS (
       SELECT 1 FROM public.furniture_category fc WHERE fc.category_id = c.category_id
     )
  UNION
  SELECT parent.category_id, parent.parent_id
  FROM public.category parent
  JOIN categories_a_garder child ON child.parent_id = parent.category_id
)
DELETE FROM public.category c
WHERE NOT EXISTS (
  SELECT 1 FROM categories_a_garder garder WHERE garder.category_id = c.category_id
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.furniture WHERE product_id IS NULL) THEN
    RAISE EXCEPTION 'Phase 3 : des meubles sans product_id subsistent';
  END IF;
END
$$;

ALTER TABLE public.furniture
  ALTER COLUMN product_id SET NOT NULL,
  DROP CONSTRAINT IF EXISTS furniture_product_id_fkey;

ALTER TABLE public.furniture
  ADD CONSTRAINT furniture_product_id_fkey
  FOREIGN KEY (product_id) REFERENCES public.product (product_id) ON DELETE CASCADE;
