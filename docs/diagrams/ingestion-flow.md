# Flux d'ingestion (phase 3)

Implemente en phase 3, tache 4 : `meubly-back/ingestion/` (adaptateurs, rapprochement, `run.js`,
commande `npm run ingest`) et `meubly-back/repositories/ingestionRepository.js`, seul module de la
collecte qui ecrit en base. Les anciens scripts de `bd/ingestion/` restent geles et ne doivent pas
etre lances.

![Flux d'ingestion : choix des marques, lecture, decision par EAN, ecriture, statut puis peremption](ingestion-flow.svg)

Regles :

- l'ingestion n'ecrit jamais `cached_min_price` / `cached_nb_offers` ni `price_history` : la base s'en charge ;
- une offre revue sans changement de prix ne cree pas de ligne d'historique ;
- jamais de meuble cree sans EAN valide : un rapprochement par le titre reste une proposition ;
- une execution `failed` ne perime rien : un blocage ne doit pas vider les offres ;
- `ingestion_run` et `click_out` ne sont accessibles qu'au service role ; `--all` purge les clics de plus de 13 mois.
