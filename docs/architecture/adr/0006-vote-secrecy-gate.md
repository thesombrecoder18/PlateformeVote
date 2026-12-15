# ADR-0006 : Gate du secret du vote

## Statut
Accepte - 2026-11-03 (GATE ABSOLUE)

## Decision

Aucun scrutin reel ne peut etre active avant que le protocole
cryptographique de vote soit selectionne, documente, valide
par une revue specialisee independante et integre via un adaptateur isole.

## Probleme a resoudre

Le secret du vote exige de separer :
1. Identite et eligibilite : qui peut voter
2. Droit de participation : empecher le double vote
3. Bulletin : recevoir le choix sans conserver l identite

Une simple separation de tables ou l absence de user_id dans l urne
ne prouve pas l anonymat. Les horodatages, journaux, identifiants
de requete et metadonnees peuvent permettre une correlation.

## Regles absolues

- Ne PAS inventer de cryptographie maison
- Ne PAS implementer de signature aveugle, mixnet ou homomorphe DIY
- Etudier des protocoles eprouves, documenter le choix, faire valider
- Integrer via une interface isolee apres validation externe
- Jusqu a validation : mode sandbox uniquement, marque NON_PRODUCTION
- La variable NEXT_PUBLIC_VOTE_MODE=sandbox_non_production doit etre presente

## Gate de production

Un scrutin reel necessite cumulativement :
1. Protocole selectionne, documente et evalue
2. Audit de securite independant (architecture + code + crypto + pentest)
3. Vulnerabilites critiques/elevees corrigees et retestees
4. Plan de sauvegarde/restauration teste
5. Monitoring et procedure incident operationnels
6. Conformite donnees personnelles (loi 2008-12 Senegal)
7. Approbation explicite de mise en production

## Consequences

- S22 est une etape de recherche et decision (pas de code de vote)
- S23 cree uniquement un adaptateur sandbox
- Le schema de la table bulletins depend du protocole (pas avant S22)

## Évaluation S22 — 6 décembre 2026

Belenios est le premier candidat à reproduire en recette, avec une version figée, une autorité de génération des justificatifs indépendante et des autorités de dépouillement externes. Son implémentation permet de vérifier la présence d’un bulletin et la correspondance du résultat avec les preuves publiées. L’essai doit utiliser l’implémentation de référence. [Fonctionnement](https://www.belenios.org/howitworks.html) · [Instructions de vérification](https://www.belenios.org/instructions.html)

| Point à décider | Alignement ou écart constaté | Preuve attendue |
| --- | --- | --- |
| Choix simple et postes multiples | La spécification permet plusieurs questions et un dépouillement homomorphe pour les choix bornés. | Reproduire un bulletin Oui/Non et deux postes, puis comparer les contraintes et les agrégats aux règles affichées. |
| Unicité du vote | Par défaut, Belenios accepte de nouvelles soumissions avec le même justificatif et conserve le dernier bulletin. Le serveur Belenios 3.0 expose `<deny-revote/>` pour refuser la resoumission. Le code du serveur confirme cette branche. | Démontrer une seule soumission acceptée lors de l’[essai web](../../roadmap/sprints/SPRINT-22.md#vérification-du-refus-de-resoumission-côté-serveur), puis répéter sur la topologie retenue. Si cette garantie est indisponible, soumettre l’écart à arbitrage ou changer de protocole. |
| Liste gelée et quorum | Belenios empêche les changements d’électeurs après ouverture. Le traitement du blanc dans le quorum et les règles de départage de PlateformeVote restent à valider. | Comparer la liste autorisée à la référence gelée et rejouer les cas de quorum, blanc, égalité et second tour avec données fictives. |
| Secret et séparation des pouvoirs | Les déploiements avec autorités externes présentent des hypothèses de confiance différentes du mode par défaut. L’appareil électeur et la coercition restent des limites documentées. | Faire examiner la séparation des rôles, de l’hébergement, des traces, des justificatifs et des clés. Rejouer la perte d’une autorité et la procédure d’incident. |
| Preuves publiables | L’urne chiffrée et le résultat sont vérifiables avec l’outillage de référence. Leur publication a des implications de rétention et de confidentialité. | Vérifier localement une élection synthétique depuis les éléments publics, puis documenter ce qui sera conservé et qui pourra le consulter. |

Sources pour ces points : [spécification Belenios](https://www.belenios.org/specification.pdf), [FAQ Belenios](https://www.belenios.org/faq.html), [limites de Belenios 3.1](https://www.belenios.org/caveats.pdf).

Helios reste une solution de comparaison pour la vérifiabilité ouverte. Son périmètre opérationnel, ses garanties de confidentialité et sa compatibilité avec les règles locales doivent être mesurés avec les mêmes cas avant de le considérer comme substitut. [Documentation et publications Helios](https://vote.heliosvoting.org/docs)

## Résultats de la recette isolée — 12 décembre 2026

Belenios 3.0 satisfait les cas synthétiques exécutés de choix borné, de vote blanc exclusif et d’unicité avec `<deny-revote/>`. L’archive vérifiée contient l’empreinte du dernier bulletin accepté. La liste reste identique après une tentative de modification par l’administrateur après ouverture. Les règles de quorum et d’égalité ont été vérifiées dans la simulation PlateformeVote sur les mêmes agrégats. [Rapport de recette S22](../../roadmap/sprints/SPRINT-22.md)

Belenios reste candidat. L’adoption dépend encore du raccordement des agrégats aux règles métier, de la validation sur l’infrastructure retenue et de la revue spécialisée indépendante. La base PlateformeVote accepte seulement les états de préparation `draft` et `archived`. Un rapport de préparation complet ne peut pas écrire un état d’ouverture. Aucun bulletin réel ne doit être confié au protocole avant validation spécialisée et décision de production.

Le futur adaptateur doit conserver le statut de quorum indéterminé lorsque le règlement exclut les bulletins entièrement blancs et que le dépouillement ne fournit que des blancs par question. Deux archives valides donnent des agrégats par question identiques avec un nombre de blancs intégraux différent. Pour rendre ce calcul disponible, il faudra un agrégat global vérifiable, compatible avec le secret du vote, puis une revue indépendante. Toute modification de la règle métier exige un arbitrage. [Contre-exemple vérifié](../../roadmap/sprints/SPRINT-22.md#jeu-de-recette-synthétique)
