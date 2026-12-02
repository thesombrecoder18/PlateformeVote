# Plateforme SaaS de vote electronique

Plateforme SaaS multi-organisations pour organiser des scrutins en ligne.
Cible : associations, entreprises, universites, syndicats, clubs et federations.

## Statut

Phase B - Identite, tenant et controle d acces (S05).
Le portail et le catalogue sont disponibles en sandbox.

## Quatre espaces

1. Portail public institutionnel
2. Espace electeur (mobile-first)
3. Backoffice organisation
4. Backoffice central de la plateforme

## Stack technique

- Next.js App Router + TypeScript strict
- Supabase (PostgreSQL, Auth, Storage)
- Tailwind CSS
- pnpm

## Prerequis

- Node.js >= 22.12
- pnpm >= 8 (installer : npm install -g pnpm)
- Projet Supabase de developpement pour les integrations serveur

## Installation

  git clone <repo>
  pnpm install
  cp .env.example .env.local
  # Remplir les variables dans .env.local
  pnpm dev

Ouvrir http://localhost:3000/fr ou http://localhost:3000/en.
Le catalogue des composants est disponible en developpement sur /fr/design et /en/design.

`pnpm preview` reconstruit et lance l apercu local sur http://127.0.0.1:3101/fr. Son build est isole des builds utilises par le serveur de developpement et les tests.

## Installation PWA et tests

    pnpm build
    pnpm start

Sur localhost ou HTTPS, utiliser le menu d installation du navigateur.
Le service worker est active dans le build de production.

    pnpm exec playwright install chromium
    pnpm test:e2e

## Documentation

- AGENTS.md : consignes pour agents de developpement
- STATUS.md : etat actuel du projet
- docs/product/CAHIER_DES_CHARGES_COMPLET.md : cahier des charges
- docs/roadmap/SPRINTS.md : plan des 34 sprints
- docs/ai/START_HERE.md : guide de demarrage rapide
- [Audit et refonte](docs/features/design-system/AUDIT_REFONTE.md)
- [Cartographie et parcours](docs/product/CARTOGRAPHIE_PARCOURS.md)
- [Backoffice des scrutins et comptes sandbox](docs/features/elections/README.md)
- [Migration SQL unique de Supabase](supabase/migrations/20261202000200_initial_schema.sql)

## Avertissement securite

Ce projet est en developpement. Le mode sandbox ne constitue pas
une certification de securite electorale. Aucun scrutin reel
ne doit utiliser ce logiciel sans audit de securite independant.

Voir SECURITY.md et docs/security/PRODUCTION_SECURITY_GATE.md.

## Licence

A definir.
