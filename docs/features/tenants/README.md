# Gestion multi-tenant

## S05 et S06

S05 introduit organizations, domains, organization_preferences et organization_branding. Un UUID immuable identifie chaque organisation. Le slug est une etiquette DNS unique et le domaine complet est unique. Un domaine commence avec verified = false. Les preferences acceptent FR et EN.

## Resolution cote serveur

Le module resolve-context.ts accepte un hostname fourni par l integration serveur. Le nom doit correspondre a un domaine verifie et a une organisation active. En developpement, un appelant serveur peut utiliser un slug configure explicitement pour tester sur localhost.

Le resultat contient tenantId et slug. Une absence de correspondance produit null. Une erreur de base produit un message generique. Les routes protegees verifient separement la session, l appartenance et les permissions. L integration du resolveur aux parcours tenant suivra avec ces parcours.

## Donnees et acces

Les quatre tables forcent la RLS et reservent les operations aux appels serveur privilegies. S06 couvre les politiques et tests inter-tenant. Le modele respecte les etats du cahier des charges. Les transitions de demande et le provisionnement sont implementes dans leurs sprints respectifs.

## Verification

Les tests unitaires couvrent le resolveur. Les tests pgTAP couvrent les contraintes, les collisions et les privileges. Les donnees de test sont synthetiques et transactionnelles.

## References

- Exigences de cycle de vie et de cloisonnement dans le cahier des charges, section 5 et sprint 05.
- Securite et audit dans SECURITY_BASELINE.md et THREAT_MODEL.md. Les journaux excluent le contenu des bulletins et les choix de vote.
- Parcours futurs en FR et EN selon ADR-0005, avec une cible WCAG 2.2 AA.
