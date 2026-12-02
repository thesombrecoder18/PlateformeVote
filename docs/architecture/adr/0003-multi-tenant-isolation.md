# ADR-0003 : Isolation multi-tenant

## Statut
Accepte - 2026-11-03

## Decision

Isolation par tenant_id (UUID stable) sur toutes les tables metier,
RLS PostgreSQL, grants/revokes explicites, et tests inter-tenant.

## Regles

1. Chaque table metier porte un tenant_id non nullable
2. Le sous-domaine identifie le contexte, n autorise rien
3. Le tenant est resolu cote serveur depuis la session auth
4. Un tenant_id fourni par le navigateur n est jamais cru
5. RLS activee sur toute table exposee
6. Tests negatifs : user du tenant A ne peut pas lire les donnees du tenant B

## Consequences

- Middleware Next.js obligatoire pour la resolution tenant
- Pas de table sans tenant_id (sauf tables plateforme globales)
- Tests d isolation obligatoires pour chaque entite

## Mise en oeuvre S05

- La racine organizations utilise tenant_id comme cle primaire immuable. Domains, preferences et branding portent une cle etrangere vers cette racine.
- Le resolveur serveur accepte un nom d hote fourni par l integration serveur et exige une association verifiee avec une organisation active. Le mode demonstration prend un slug configure cote serveur en environnement development.
- Le resolveur retourne le contexte. Les routes protegees doivent ensuite verifier la session, l appartenance et les permissions.
- Les tables ont la RLS forcee et l acces serveur privilegie. S06 definit les acces par membre et leurs tests inter-tenant.

## Tranche sandbox des brouillons

Les adhesions relient un utilisateur Supabase a une organisation. Les organisations actives sont visibles aux seuls membres, par une policy RLS. Les operations sur les scrutins utilisent cette meme visibilite et la session utilisateur. Les grants limitent les colonnes modifiables aux champs du brouillon. Le service role est reserve a l initialisation des comptes locaux.
