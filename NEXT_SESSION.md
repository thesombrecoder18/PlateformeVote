# NEXT_SESSION.md - Reprise de PlateformeVote

## Prochaine action

Valider les demandes d’espace et l’initialisation du premier super administrateur sur une pile Supabase de test. Suivre les critères et la procédure de validation dans `docs/features/organizations/README.md`, puis appliquer le circuit de publication.

Valider le backoffice des brouillons sur la pile locale Supabase en suivant docs/features/elections/README.md. Les 11 assertions d isolation et de persistance SQL passent sous PostgreSQL embarque.

Terminer la validation S05. Demarrer une pile Supabase locale avec la CLI et Docker, appliquer les migrations sur cette pile, puis lancer les tests SQL.

    supabase start
    supabase db reset --local
    supabase test db

Verifier la migration consolidee sur une base locale et regenerer les types si necessaire. Une fois les criteres S05 valides, definir les criteres S06 pour les politiques et les tests inter-tenant.

## Lire dans cet ordre

1. AGENTS.md
2. STATUS.md
3. NEXT_SESSION.md
4. docs/roadmap/SPRINTS.md et docs/roadmap/sprints/SPRINT-05.md
5. docs/features/tenants/README.md
6. docs/product/CAHIER_DES_CHARGES_COMPLET.md
7. docs/architecture/DECISIONS.md et ADR-0003
8. docs/ai/START_HERE.md

## Etat de reprise

- Base Git : e505ad3, branche main. Le modele S05 est versionne.
- Schema complet dans supabase/migrations/20261202000200_initial_schema.sql.
- Tests SQL dans supabase/tests/tenants.test.sql.
- Resolveur dans src/lib/tenants/resolve-context.ts, tests dans tests/unit/tenants.
- Typecheck, lint, Vitest et build verifies. PGlite a valide la migration, l inverse et les 14 assertions SQL.
- La suite pgTAP reste a executer sur la pile Supabase locale. La CLI et Docker sont absents de l environnement.
- Le contexte S05 doit etre suivi par des verifications de session, d appartenance et de permissions quand les routes tenant seront integrees.
- Les routes publiques ont ete refondues. Voir docs/features/design-system/AUDIT_REFONTE.md et ADR-0008 avant de prolonger le portail ou le service worker.
- Voir docs/product/CARTOGRAPHIE_PARCOURS.md pour les points d entree et les permissions des futurs espaces. Le catalogue est reserve a pnpm dev.
