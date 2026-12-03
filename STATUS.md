# Project Status
Updated: 2026-12-02
Repo: https://github.com/thesombrecoder18/PlateformeVote
Current phase: Phase B - Identite, tenant, controle d acces
Current sprint: S05 - Modele organisation/tenant
Overall status: active

## Demandes d’espace et administration centrale

Parcours FR/EN implémenté sous `WORKSPACE_ONBOARDING_ENABLED`. La migration incrémentale ajoute le registre central, les demandes, les invitations et l’audit. Validation de la pile Supabase Auth, du MFA et de la livraison Brevo en attente sur un environnement de test isolé. Le parcours reste fermé en production.

## Stack technique
- Next.js App Router + TypeScript strict
- Tailwind CSS 3.4
- Supabase (PostgreSQL, Auth, Storage) - projet: eqwqrwvtzkspednlruys
- next-intl FR/EN - routing [locale]
- pnpm 12.16.1
- Vitest + Playwright, tests du portail, du catalogue et de la PWA

## Arborescence cle
src/
  app/[locale]/          # accueil + /design
  components/ui/         # boutons, champs, alertes, badges, dialogue, tableau, nav
  components/            # sandbox-banner, config-warning
  i18n/request.ts        # config next-intl, fuseau Africa/Dakar
  lib/
    design/              # tokens + contraste
    supabase/            # client.ts + server.ts + admin.ts
    i18n/
      routing.ts         # locales: [fr, en]
      format.ts          # dates, heures, nombres, pourcentages
      messages/          # fr.json + en.json
  middleware.ts          # auth Supabase + i18n
  styles/globals.css
  types/                 # database.ts (S04/S05) + index.ts

## Verified complete
- S00 : Documentation gouvernance
- S01 : Bootstrap Next.js, adaptateurs Supabase SSR, next-intl FR/EN, banniere sandbox
- S02 : Design system initial
  - Tokens et contraste verifies
  - Composants de base et page /fr/design, /en/design
  - Focus, lien d evitement, cibles 44 px, mouvement reduit
  - Palette de travail encore exploratoire (cahier 22.1), pas une identite figee
- S03 : Internationalisation FR/EN
  - Routage [locale] et dictionnaires deja poses en S01
  - Dates, heures, nombres et pourcentages selon la locale
  - Fuseau d affichage Africa/Dakar, en attendant une preference d organisation
- S04 : Architecture Supabase et migrations
  - Migration platform_settings appliquee sur le projet distant
  - RLS forcee, anon/authenticated sans privilege, tests unitaires verts
  - pgTAP non execute (CLI/Docker absents)

## In progress
- S05 : modele, resolution serveur et tests implementes localement.
- Validation Supabase locale de la migration et de pgTAP a effectuer.
- Backoffice des brouillons et isolation SQL implementes pour le sandbox local. Connexion et parcours navigateur authentifie a valider sur la pile Supabase.

## Portail public et PWA

- Accueil FR/EN oriente vers les parcours organisation et invitation, FAQ et page introuvable localisee.
- Catalogue de composants reserve au developpement. Voir docs/product/CARTOGRAPHIE_PARCOURS.md.
- Manifeste, icones d installation et pages generiques hors connexion.
- Validation du portail et de la PWA sur Edge, 11 tests navigateur et 25 tests unitaires.
- Audits des dependances de production et de developpement sans avis apres les mises a niveau.
- Rapport d audit et choix techniques dans docs/features/design-system/AUDIT_REFONTE.md.

## Blocked / waiting
- SESSION_SECRET dans .env.local (requis au S07)
- Sous-domaines multi-tenant (requis en production)
- Audit securite independant (gate production)
- Protocole cryptographique vote (gate S22)

## Critical risks / gates
- GATE VOTE : aucun scrutin reel sans protocole + audit independant
- GATE PRODUCTION : aucune donnee electorale reelle
- Conformite CDP Senegal a examiner avant traitement reel

## Last verification
- Base Git : e505ad3 feat(portail): refondre le portail et activer la PWA
- Le modele S05 est versionne. La validation sur la pile Supabase reste ouverte.
- Typecheck, lint, Vitest et build verifies le 2026-12-01.
- Migration, inverse et 14 assertions SQL verifies avec PostgreSQL embarque (PGlite).
- Validation pgTAP Supabase en attente de la CLI et de Docker.

## Next action
Valider S05 sur une pile Supabase locale, puis definir les criteres S06.
