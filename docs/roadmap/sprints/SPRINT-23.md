# S23 - Adaptateur de vote sandbox

## Phase: E
## Statut: NOT STARTED
## Objectif
Interface isolee, mode NON_PRODUCTION, garde-fous
## Dependances: S22
## Livrables
- [ ] Adaptateur isolé pour une élection fictive et des résultats agrégés.
- [ ] Rapport de dépouillement de recette avec état du quorum et égalités par poste.
- [ ] Vérification indépendante des archives avec l’outil officiel, puis transfert des seuls agrégats vérifiés vers les règles de PlateformeVote.

## Criteres d acceptation
- Le mode sandbox utilise uniquement des électeurs et des scrutins fictifs. Aucun accès à un scrutin réel, aucun envoi externe et aucune transition de production.
- Les agrégats correspondent à la version du bulletin et à la liste électorale gelées. Une archive invalide ou des agrégats incohérents ne produisent aucun verdict.
- Lorsque le règlement exclut les bulletins entièrement blancs, l’absence d’un total global vérifiable laisse le quorum indéterminé. Les seuls blancs par question ne suffisent pas. Le test de ce cas s’appuie sur `quorumFromVerifiedTally` et le [contre-exemple S22](SPRINT-22.md#jeu-de-recette-synthétique).
- La vérification conserve les preuves et les comptes agrégés sans exposer de choix individuels, de justificatifs ni de clés.
