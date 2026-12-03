# Etats d'une offre (`offer.status`)

Enum `public.offer_status` (phase 2). Seules les offres `active` sont visibles du public
(politique RLS `offer_read_active`), comptent dans les caches du meuble et exposent leur
historique de prix. Les transitions sont pilotees par l'ingestion (phase 3, tache 4 :
`ingestionRepository.expireOffers`), apres chaque execution `succeeded` ou `partial` du marchand.

![Etats d'une offre : active, stale apres 3 jours sans etre revue, removed apres 14 jours ; une offre revue redevient active](offer-states.svg)

| Etat | Visible du public | Compte dans `cached_*` | Historique lisible |
|---|---|---|---|
| `active` | oui | oui | oui |
| `stale` | non | non | non |
| `removed` | non | non | non |

Une offre ne descend que d'un cran par execution : une offre `active` non revue depuis 15 jours
passe `stale`, puis `removed` a l'execution suivante. Une execution `failed` ne perime rien.
