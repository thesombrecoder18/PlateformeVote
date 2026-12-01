# S05 - Modele organisation/tenant

## Phase B
## Statut: IN PROGRESS

## Objectif

Stocker les organisations, leurs domaines, leurs preferences et leur branding.
Resoudre un contexte tenant explicite cote serveur.

## Dependances

S04

## Criteres d acceptation

- [x] Un UUID stable identifie chaque organisation, independamment du slug et du domaine.
- [x] Slugs et domaines normalises, uniques et verifies par des contraintes SQL.
- [x] Etats du cahier des charges, preferences FR/EN et branding relies a une organisation existante.
- [x] RLS forcee et privileges explicites sur les quatre tables.
- [x] Le serveur resout une organisation active via un domaine verifie ou un slug de demonstration controle. Le contexte est distinct de l autorisation.
- [x] Migration inverse, types TypeScript et tests de contraintes et de resolution disponibles.
- [x] Typecheck, lint, tests et build passent.

- [ ] Suite pgTAP executee avec la CLI Supabase sur la pile locale.

La migration, son inverse et les 14 assertions SQL ont ete verifies avec PostgreSQL embarque (PGlite).

## Perimetre suivant

S06 introduit les politiques par membre et les tests inter-tenant avec des utilisateurs.
