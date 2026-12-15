# S22 - Etude et decision protocole de vote

## Phase: E
## Statut: IN PROGRESS
## Objectif
GATE: analyse menace, protocoles eprouves, ADR, validation externe
## Dependances: S21
## Livrables
- [x] Évaluation documentaire initiale et critères d’essai dans l’ADR-0006.
- [x] Démonstration de référence Belenios 3.0 reproduite sous Debian. [Exécution GitHub](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/47597810758)
- [x] Variante PlateformeVote à quatre électeurs fictifs, avec deux agrégats vérifiés avant et après resoumission. [Exécution GitHub](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/47598059033)
- [x] Trois bulletins retenus avant et après resoumission. La simulation PlateformeVote confirme le quorum de 75 % avec et sans le blanc, ainsi que les deux égalités du résultat final. [Vérificateur Belenios](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/48967137469)
- [x] Quorum et égalités recalculés dans PlateformeVote à partir des agrégats effectivement produits après vérification de l’archive Belenios. [Recette de bout en bout](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/48968384644)
- [x] Deux archives vérifiées montrent la limite du calcul du quorum à partir des seuls blancs par question. [Recette du contre-exemple](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/48968642520)
- [x] Le calcul de quorum conserve l’état indéterminé quand le blanc intégral doit être exclu et que son total vérifié manque. Le même test confirme le quorum atteint quand le règlement compte tous les bulletins retenus. [Recette avec agrégats vérifiés](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/48968984388)
- [x] Réglage de refus de resoumission identifié dans le code du serveur Belenios 3.0.
- [x] Serveur Belenios 3.0 compilé et page d’accueil servie sur loopback avec et sans le réglage. [Exécution GitHub](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/47601170100)
- [x] Scénario navigateur officiel terminé dans les deux configurations avec cinq électeurs fictifs, authentification par e-mail simulée, dépouillement et vérification de l’archive. [Exécution GitHub](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/47601555789)
- [x] Sur une instance de démonstration isolée, vérification des quatre scénarios de resoumission et du nombre de bulletins retenus dans chaque archive. [Exécution GitHub](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/48963361351)
- [x] Après ouverture, ajout d’un électeur fictif refusé par l’API avec le statut HTTP 405 et liste relue identique. Le contrôle utilise un administrateur authentifié et passe dans les deux configurations. [Exécution GitHub](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/48966605708)
- [x] Rapport de recette sur Belenios 3.0 au commit figé, consigné ci-dessous avec les preuves de chaque scénario.
- [ ] Arbitrage si le logiciel ne peut pas appliquer la règle du vote unique.
- [ ] Revue spécialisée indépendante et décision d’adoption documentée.
## Criteres d acceptation
- Le même jeu synthétique démontre les contraintes par question, le gel de la liste, le décompte du blanc, le quorum et l’égalité.
- Le traitement simultané de deux soumissions respecte la règle métier retenue.
- Le résultat est reproductible au moyen du vérificateur de référence.
- La revue examine la séparation des autorités, les journaux, la rétention et les scénarios d’incident.

## Jeu de recette synthétique

Créer quatre électeurs fictifs et deux questions à choix unique. La première oppose Oui et Non, la seconde deux candidatures fictives. Fixer le quorum à 75 % et demander un second tour en cas d’égalité. Soumettre deux bulletins ordinaires, un bulletin blanc et laisser le quatrième électeur absent. Les bulletins ordinaires choisissent chacun une réponse différente à chaque question. Chaque choix doit compter une voix. Le quorum exige trois participations. Répéter l’évaluation avec et sans comptabilisation du blanc dans le quorum. La configuration ne lance aucun second tour automatiquement.

Le contrôle après ouverture lit la liste avec une session administrateur, soumet l’ajout d’un électeur fictif et relit la liste pour vérifier son intégrité. Le moniteur officiel compare aussi l’empreinte de la liste entre les étapes de vote et de dépouillement. Ce contrôle porte sur le serveur de référence isolé. [Recette du gel et des archives](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/48966605708)

Le script `scripts/verify-belenios-revote.sh` a confirmé un résultat initial de deux voix Oui, puis une égalité Oui/Non après remplacement du bulletin. Le blanc et les voix de la présidence restent comptés séparément. Chaque résultat a été vérifié par Belenios. L’essai utilise l’outil en ligne de commande et ne démontre pas le comportement concurrent du service web.

Avec un même justificatif fictif, l’outil officiel a validé le bulletin témoin puis rejeté trois bulletins qui dépassent le maximum de choix, omettent le choix obligatoire à la présidence ou combinent le blanc et un candidat. Les deux archives de dépouillement sont toujours valides et contiennent chacune trois bulletins retenus. [Recette des contraintes](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/48968022889)

Le test `tests/unit/ballot-simulation.test.ts` rejoue la répartition finale du même scénario dans la simulation de PlateformeVote. Sur quatre électeurs fictifs, le seuil de 75 % exige trois participations. Les deux bulletins exprimés et le blanc atteignent le seuil si le règlement compte le blanc. Avec deux participations comptabilisées, le seuil est manqué. Les deux questions présentent une égalité au seuil de classement. Dans la recette de bout en bout, le script exporte ces agrégats après vérification de l’archive et le test les utilise pour exécuter les mêmes calculs. Cette correspondance concerne les deux questions du jeu synthétique. L’adaptateur applicatif et le traitement des autres structures de scrutin restent à développer.

Dans le contre-exemple, deux archives contiennent chacune trois bulletins retenus. Chaque question affiche un blanc, une voix pour le premier choix et une pour le second. Dans la première archive, le même bulletin est blanc sur les deux questions. Dans la seconde, deux bulletins différents portent chacun un blanc. Sur quatre électeurs avec un quorum de 75 %, exclure le blanc intégral donne respectivement deux et trois participations. Les mêmes totaux par question conduisent donc à deux décisions de quorum différentes. [Résultats vérifiés](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/48968642520)

### Vérification du refus de resoumission côté serveur

Sur le commit amont figé, `deny_revote` vaut `false` par défaut. Le modèle de configuration restreinte documente `<deny-revote/>`. Une fois ce réglage activé, la branche qui traite un justificatif déjà utilisé renvoie `RevoteNotAllowed` avant d’ajouter le nouveau bulletin. Le stockage sur fichiers utilise des verrous indexés en mémoire dont la portée doit être vérifiée pour la topologie choisie. [Configuration restreinte](https://github.com/glondu/belenios/blob/5a1596cefcc0944467ddc4bc9cdb0f24013b0d05/demo/ocsigenserver-restricted.conf.in) · [Persistance des bulletins](https://github.com/glondu/belenios/blob/5a1596cefcc0944467ddc4bc9cdb0f24013b0d05/src/web/server/common/web_persist.ml) · [Stockage sur fichiers](https://github.com/glondu/belenios/blob/5a1596cefcc0944467ddc4bc9cdb0f24013b0d05/src/web/server/filesystem/main.ml)

Sur un serveur isolé, rejouer le même scrutin synthétique avec et sans ce paramètre.

- Sans le paramètre, soumettre successivement deux choix avec le même justificatif. Vérifier que les deux soumissions sont acceptées et que seul le dernier bulletin est retenu.
- Avec le paramètre, vérifier qu’une deuxième soumission est rejetée. Sur un nouveau scrutin, soumettre ensuite deux bulletins distincts simultanément avec le même justificatif. Exiger une acceptation, un rejet et un seul bulletin retenu.
- Dans chaque cas, vérifier l’archive avec l’outil de référence et rapprocher le bulletin retenu de l’accusé d’acceptation. Conserver les résultats agrégés et les statuts sans publier les justificatifs. Répéter l’essai sur la topologie de déploiement retenue avant de conclure sur la concurrence.

Le workflow vérifie les résultats suivants pour deux bulletins utilisant le même justificatif fictif. Chaque archive reconstruite depuis les fichiers du moniteur officiel a passé `belenios-tool election verify` et contient un bulletin retenu selon `compute-ballot-summary`. [Recette des quatre cas](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/48963361351)

| Configuration | Soumissions simultanées | Soumissions successives | Bulletins retenus par scénario |
|---|---|---|---|
| Par défaut | Une acceptation et un rejet `ExpiredBallot` | Deux acceptations | 1 |
| Avec `<deny-revote/>` | Une acceptation et un rejet `ExpiredBallot` | Une acceptation et un rejet `RevoteNotAllowed` | 1 |

Dans chacun des quatre cas, la recette a aussi vérifié que l’empreinte hexadécimale du seul bulletin retenu correspond au dernier accusé d’acceptation. Cela confirme notamment que, dans le mode par défaut, le second bulletin accepté lors de la soumission successive remplace le premier. La répétition sur la topologie de déploiement reste à faire. [Recette avec rapprochement des empreintes](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/48965275520)

L’outil de charge officiel sait préparer un scrutin fictif et produire des bulletins avec les bibliothèques Belenios. Son répartiteur attribue chaque justificatif à une seule requête au sein d’une exécution, même lorsque la concurrence vaut deux. Il journalise aussi les statuts inattendus sans faire échouer la commande de vote. Pour la recette d’unicité, le test doit donc déclencher deux soumissions distinctes avec le même justificatif et valider explicitement les réponses du serveur ainsi que le bulletin retenu dans l’archive. [Préparation du scrutin](https://github.com/glondu/belenios/blob/5a1596cefcc0944467ddc4bc9cdb0f24013b0d05/tests/scaling/setup.ml) · [Répartition des soumissions](https://github.com/glondu/belenios/blob/5a1596cefcc0944467ddc4bc9cdb0f24013b0d05/tests/scaling/vote.ml)

Le workflow `recette-belenios-web.yml` compile le serveur de démonstration officiel sous Linux, après avoir vérifié que le tag `3.0` correspond au commit figé. Il démarre un conteneur neuf pour chacun des deux réglages, vérifie les resoumissions, puis rejoue le scénario navigateur de référence `local one 5 none charlie email`. Ce scénario dépose un bulletin par électeur et vérifie l’archive à plusieurs étapes. L’authentification par e-mail utilise une boîte fictive locale.

Le workflow `recette-belenios.yml` exécute la démonstration officielle synthétique Belenios 3.0 dans Debian Trixie avec le paquet `belenios-tool=3.0+dfsg-2` et les fixtures du commit amont `5a1596cefcc0944467ddc4bc9cdb0f24013b0d05`. Il compare le résultat attendu, puis lance à nouveau le vérificateur sur l’archive. Les données générées restent temporaires. Cet essai de référence ne démontre ni l’acceptation exclusive d’une seule soumission dans le service web, ni l’interopérabilité avec les données PlateformeVote.
