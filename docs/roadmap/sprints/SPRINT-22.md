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
- [x] Réglage de refus de resoumission identifié dans le code du serveur Belenios 3.0.
- [x] Serveur Belenios 3.0 compilé et page d’accueil servie sur loopback avec et sans le réglage. [Exécution GitHub](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/47601170100)
- [x] Scénario navigateur officiel terminé dans les deux configurations avec cinq électeurs fictifs, authentification par e-mail simulée, dépouillement et vérification de l’archive. [Exécution GitHub](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/47601555789)
- [x] Sur une instance locale avec la configuration par défaut, deux soumissions simultanées avec le même justificatif ont donné une acceptation et un rejet pour bulletin expiré. La vérification finale du bulletin retenu reste à établir. [Exécution GitHub](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/48962292778)
- [ ] Rapport d’un essai sur une version figée du logiciel de référence et un jeu synthétique.
- [ ] Arbitrage si le logiciel ne peut pas appliquer la règle du vote unique.
- [ ] Revue spécialisée indépendante et décision d’adoption documentée.
## Criteres d acceptation
- Le même jeu synthétique démontre les contraintes par question, le gel de la liste, le décompte du blanc, le quorum et l’égalité.
- Le traitement simultané de deux soumissions respecte la règle métier retenue.
- Le résultat est reproductible au moyen du vérificateur de référence.
- La revue examine la séparation des autorités, les journaux, la rétention et les scénarios d’incident.

## Jeu de recette synthétique

Créer quatre électeurs fictifs et deux questions à choix unique. La première oppose Oui et Non, la seconde deux candidatures fictives. Fixer le quorum à 75 % et demander un second tour en cas d’égalité. Soumettre deux bulletins ordinaires, un bulletin blanc et laisser le quatrième électeur absent. Les bulletins ordinaires choisissent chacun une réponse différente à chaque question. Chaque choix doit compter une voix. Le quorum exige trois participations. Répéter l’évaluation avec et sans comptabilisation du blanc dans le quorum. La configuration ne lance aucun second tour automatiquement.

Rejouer la soumission simultanée avec le même justificatif et relever séparément le nombre de soumissions acceptées et le nombre de bulletins retenus. Tester la possibilité de modification de la liste après ouverture et rejouer la vérification des preuves sur une copie indépendante.

Le script `scripts/verify-belenios-revote.sh` a confirmé un résultat initial de deux voix Oui, puis une égalité Oui/Non après remplacement du bulletin. Le blanc et les voix de la présidence restent comptés séparément. Chaque résultat a été vérifié par Belenios. L’essai utilise l’outil en ligne de commande et ne démontre pas le comportement concurrent du service web.

### Vérification du refus de resoumission côté serveur

Sur le commit amont figé, `deny_revote` vaut `false` par défaut. Le modèle de configuration restreinte documente `<deny-revote/>`. Une fois ce réglage activé, la branche qui traite un justificatif déjà utilisé renvoie `RevoteNotAllowed` avant d’ajouter le nouveau bulletin. Le stockage sur fichiers utilise des verrous indexés en mémoire dont la portée doit être vérifiée pour la topologie choisie. [Configuration restreinte](https://github.com/glondu/belenios/blob/5a1596cefcc0944467ddc4bc9cdb0f24013b0d05/demo/ocsigenserver-restricted.conf.in) · [Persistance des bulletins](https://github.com/glondu/belenios/blob/5a1596cefcc0944467ddc4bc9cdb0f24013b0d05/src/web/server/common/web_persist.ml) · [Stockage sur fichiers](https://github.com/glondu/belenios/blob/5a1596cefcc0944467ddc4bc9cdb0f24013b0d05/src/web/server/filesystem/main.ml)

Sur un serveur isolé, rejouer le même scrutin synthétique avec et sans ce paramètre.

- Sans le paramètre, soumettre successivement deux choix avec le même justificatif. Vérifier que les deux soumissions sont acceptées et que seul le dernier bulletin est retenu.
- Avec le paramètre, vérifier qu’une deuxième soumission est rejetée. Sur un nouveau scrutin, soumettre ensuite deux bulletins distincts simultanément avec le même justificatif. Exiger une acceptation, un rejet et un seul bulletin retenu.
- Dans chaque cas, vérifier l’archive avec l’outil de référence et rapprocher le bulletin retenu de l’accusé d’acceptation. Conserver les résultats agrégés et les statuts sans publier les justificatifs. Répéter l’essai sur la topologie de déploiement retenue avant de conclure sur la concurrence.

La première exécution qui lit le résultat sérialisé du serveur a observé `ExpiredBallot` dans le mode par défaut. Ce code signifie que le justificatif a changé d’état entre la préparation et l’enregistrement du bulletin. La recette s’est arrêtée ensuite en recherchant l’archive que le moniteur officiel supprime après extraction. La recette corrigée télécharge à nouveau l’archive finale et vérifie son contenu dans un répertoire indépendant. Ce contrôle doit encore être validé dans les deux modes, notamment pour une seconde soumission préparée après la première acceptation. [Recette avec téléchargement indépendant](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/48962833877)

L’outil de charge officiel sait préparer un scrutin fictif et produire des bulletins avec les bibliothèques Belenios. Son répartiteur attribue chaque justificatif à une seule requête au sein d’une exécution, même lorsque la concurrence vaut deux. Il journalise aussi les statuts inattendus sans faire échouer la commande de vote. Pour la recette d’unicité, le test doit donc déclencher deux soumissions distinctes avec le même justificatif et valider explicitement les réponses du serveur ainsi que le bulletin retenu dans l’archive. [Préparation du scrutin](https://github.com/glondu/belenios/blob/5a1596cefcc0944467ddc4bc9cdb0f24013b0d05/tests/scaling/setup.ml) · [Répartition des soumissions](https://github.com/glondu/belenios/blob/5a1596cefcc0944467ddc4bc9cdb0f24013b0d05/tests/scaling/vote.ml)

Le workflow `recette-belenios-web.yml` compile le serveur de démonstration officiel sous Linux, après avoir vérifié que le tag `3.0` correspond au commit figé. Il démarre un conteneur neuf pour chacun des deux réglages et rejoue le scénario navigateur de référence `local one 5 none charlie email`. Ce scénario dépose un bulletin par électeur et vérifie l’archive à plusieurs étapes. L’authentification par e-mail utilise une boîte fictive locale. Le scénario d’unicité doit encore mesurer le résultat des deux soumissions d’un même justificatif.

Le workflow `recette-belenios.yml` exécute la démonstration officielle synthétique Belenios 3.0 dans Debian Trixie avec le paquet `belenios-tool=3.0+dfsg-2` et les fixtures du commit amont `5a1596cefcc0944467ddc4bc9cdb0f24013b0d05`. Il compare le résultat attendu, puis lance à nouveau le vérificateur sur l’archive. Les données générées restent temporaires. Cet essai de référence ne démontre ni l’acceptation exclusive d’une seule soumission dans le service web, ni l’interopérabilité avec les données PlateformeVote.
