# Backoffice des scrutins en sandbox

## Périmètre et décisions

Le dépôt fournit Supabase SSR, les organisations, le resolveur tenant et le socle FR/EN. Cette tranche ajoute les adhésions de gestionnaires et les brouillons persistés. Les politiques d’organisation et de scrutin se fondent sur l’identité Supabase et l’adhésion de la personne. Une organisation suspendue ou absente est invisible. La sélection de l’espace se fait parmi les adhésions autorisées. Une URL ou un UUID sert de filtre après cette sélection. Les actions revérifient les droits et l’état avant l’écriture. Toutes les lectures et mutations ordinaires utilisent la session utilisateur et RLS.

Le rôle gestionnaire électoral et le rôle administrateur d’organisation couvrent cette tranche locale. Aucune route de vote, de publication, d’audit ou de gestion des membres n’est ouverte. Les permissions granulaires, les invitations réelles et les exigences MFA restent à intégrer avant toute exposition du backoffice.

La liste est l’écran d’arrivée. Une page dédiée porte le formulaire et son état enregistré. Le titre suffit pour créer un brouillon, les dates calendaires sont facultatives. Le statut est imposé par la base. L’horodatage de dernière modification protège contre l’écrasement silencieux entre deux onglets. La soumission suspend le bouton en cours d’écriture et une nouvelle tentative de création identique peut retrouver son enregistrement.

Les composants de formulaire et boutons existants restent le socle. Stripe inspire la navigation par ressources. La référence shadcn/ui aide à rapprocher labels et erreurs. Une liste à filets et un formulaire sans graphique privilégient la lecture des titres et des dates. Base UI ou une bibliothèque de tableaux pourront être évaluées lorsque la complexité des contrôles le justifiera. Playwright vérifie le chemin navigateur et PostgreSQL vérifie les barrières en base. [Stripe Dashboard](https://docs.stripe.com/dashboard/basics) · [shadcn/ui Field](https://ui.shadcn.com/docs/components/radix/field) · [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/nextjs) · [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)

## Démarrage

La [migration de base](../../../supabase/migrations/20261202000200_initial_schema.sql) installe le schéma initial. Les migrations suivantes du dossier [Supabase](../../../supabase/migrations/) ajoutent les fonctionnalités de préparation, dont le bulletin, la liste électorale, les règles, les communications et les équipes.

Pour préparer la publication du parcours organisateur, comparer l’historique Supabase de l’environnement cible aux migrations de la branche retenue. Sur une base déjà initialisée, appliquer seulement les migrations manquantes dans l’ordre. La branche de recette ajoute à `main` 17 migrations, de `20261204000100` à `20261206000200`. Cet écart Git ne renseigne pas sur les migrations déjà présentes dans Supabase. Vérifier ensuite sur l’environnement cible qu’un organisateur peut créer, retrouver et modifier un brouillon.

Une base suivie par la CLI avec les anciens identifiants de migration nécessite un rapprochement de son historique avant le prochain déploiement CLI. Comparer le schéma et l’historique avant toute réparation. Le fichier SQL ne modifie pas l’historique distant.

Contrôle du projet Supabase Plateforme-vote le 14 décembre 2026. L’historique `supabase_migrations.schema_migrations` est absent et les tables de base existent déjà, dont `elections`, `workspace_invitations` et `platform_administrators`. Les tables de préparation des scrutins sont absentes. La contrainte `elections_status_check` existe et les scrutins présents ont tous le statut `draft`, compatible avec la migration d’archivage. Les 17 migrations de préparation constituent le lot candidat. Avant une application sur la base cible, vérifier le lot sur une copie du schéma existant et prévoir une sauvegarde restaurable.

En PostgreSQL embarqué, le lot des 17 migrations appliqué dans une transaction conserve un brouillon préexistant. Une erreur injectée avant la validation annule la création des nouvelles tables et colonnes. Le lot peut ensuite être relancé et aboutit sur cette même base de test.

Sur le projet cible, la RLS de `public.elections` est active. Les politiques de lecture, d’insertion et de modification contrôlées utilisent la visibilité de l’organisation comme dans le dépôt. Les droits d’écriture du rôle `authenticated` sont limités aux colonnes de préparation. La vérification du catalogue complète les essais locaux. Le test avec deux comptes distincts sur l’environnement cible reste nécessaire après la mise à niveau.

Les tests SQL restent dans `supabase/tests/`. Les comptes de démonstration sont créés séparément par `scripts/seed-backoffice.mjs`.

Prérequis locaux : Node.js et pnpm du projet, CLI Supabase et Docker en fonctionnement. Démarrer la pile avec `supabase start`, puis appliquer les migrations avec `supabase migration up --local`. Relever la configuration de **cette pile locale** avec `supabase status -o env`. Conserver la configuration distante séparément.

Configurer `.env.local` ou les variables du processus qui lance l’app :

- `NEXT_PUBLIC_SUPABASE_URL` vers l’API locale sur loopback.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` ou `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` avec la clé publique locale. La clé anon est prioritaire si les deux existent.
- `SUPABASE_SERVICE_ROLE_KEY` locale pour l’initialisation des comptes.
- `BACKOFFICE_SANDBOX=true`.
- `BACKOFFICE_DEMO_PASSWORD` avec un mot de passe de test défini localement d’au moins douze caractères. L’initialisation réutilise ce mot de passe pour les deux comptes fictifs et le garde hors des sorties.

Exécuter `node --env-file=.env.local scripts/seed-backoffice.mjs`, puis `pnpm dev` et ouvrir `http://localhost:3000/fr/backoffice`. Les gestionnaires sont `gestion-a@example.com` et `gestion-b@example.com`. Ils utilisent le mot de passe de test choisi lors de l’initialisation. Le script refuse une API distante et protège les comptes préexistants qui n’ont pas le marqueur sandbox. Les comptes sont précréés sans inscription publique ni envoi de mail.

## Scénario de validation

### Historique des brouillons

Sur la première page des brouillons, l’encart d’activité récente affiche jusqu’à cinq événements de l’organisation active. Chaque lien ouvre directement l’historique du scrutin concerné, y compris s’il a été archivé.

Les gestionnaires autorisés peuvent consulter l’activité horodatée du brouillon, y compris après archivage. Les événements sont créés dans la transaction de modification et couvrent les paramètres, le bulletin, les listes, les communications et les transitions d’archivage. Les imports regroupent les lignes modifiées. L’historique visible expose le type, l’horodatage et le nombre d’éléments concernés. Il ne contient pas de titres de candidats, d’adresses d’électeurs ni de corps d’e-mails. L’identifiant de l’auteur est conservé en base pour les contrôles internes et reste inaccessible aux gestionnaires. Les événements antérieurs au déploiement de la migration ne sont pas reconstruits.

### Contrôle de préparation

La recette Chromium confirme qu’un organisateur fictif peut créer un brouillon, le modifier et le retrouver après rechargement. À 360 px, le panneau explique les étapes incomplètes sans défilement horizontal et déplace le focus à la bonne section quand le lien de reprise est activé au clavier. Le même scénario vérifie qu’un gestionnaire d’une autre organisation ne peut pas ouvrir le brouillon. [Parcours organisateur vérifié](https://github.com/thesombrecoder18/PlateformeVote/actions/runs/49143340168)

Le lien de langue dans l’en-tête change la langue de l’espace organisateur. Il conserve la page courante et ses paramètres, par exemple l’organisation demandée à la connexion ou les filtres d’une liste. La section Communications dispose de son propre choix de langue pour modifier le modèle d’e-mail du scrutin.

Dans « Compte → Mon profil », l’organisateur connecté peut changer son mot de passe en confirmant le mot de passe actuel. Le lien « Mot de passe oublié » de la connexion demande un e-mail PlateformeVote via Brevo. Le lien ouvre le formulaire de récupération dans l’application et le jeton Supabase est vérifié à la soumission. La confirmation de demande reste identique pour les adresses connues et inconnues. L’environnement qui envoie les messages doit configurer `WORKSPACE_PUBLIC_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `BREVO_API_KEY` et `BREVO_SENDER_EMAIL`. Aucune migration supplémentaire n’est nécessaire.

Un espace sans scrutin présente les étapes à suivre. Une fois le brouillon créé, le panneau de préparation indique l’état du calendrier, du bulletin, de la liste électorale et des règles à partir du rapport serveur. Le bouton mène à la première section incomplète, puis à l’aperçu quand les quatre contrôles passent. Le parcours navigateur vérifie notamment que le bouton évolue après l’enregistrement des dates et que la présence d’un candidat seul ne valide pas le bulletin.

Le rapport serveur rassemble les dates, la configuration du bulletin, le nombre d’électeurs éligibles, la règle de départage et le nombre de messages personnalisés à partir d’une même lecture de la base. Il indique les sections à compléter et ne renvoie aucun compteur à une autre organisation. La préparation du brouillon et l’autorisation d’ouvrir un vote sont deux décisions distinctes. Le protocole électoral, l’audit indépendant et les autres conditions de mise en production continuent de conditionner l’ouverture.

### Archives des brouillons

Un gestionnaire autorisé peut archiver un brouillon et le restaurer depuis l’onglet Archives. L’archive conserve le calendrier et le bulletin, interdit les modifications et conserve le reste de sa configuration pour la restauration. La transition contrôle le tenant, le rôle, le niveau d’assurance et la dernière version connue. Les écritures concurrentes sur les postes, choix, listes électorales et messages verrouillent le brouillon parent pour respecter la transition.

### Retrouver et reprendre un brouillon

La liste cherche une partie du titre sans distinguer la casse et filtre selon la présence des dates. La pagination conserve la recherche et le filtre. Les résultats sont limités à l’organisation autorisée par les politiques existantes. Une navigation dans le brouillon permet d’accéder au calendrier, au bulletin, à l’aperçu, à la liste électorale, aux règles, à la présentation et aux messages.

### Réutiliser un brouillon

La duplication crée un nouveau brouillon dans la même organisation. La copie reprend la structure du bulletin, les choix, les règles, la présentation et les messages personnalisés dans la même transaction. Les dates et la liste électorale repartent à vide. Les postes et les choix reçoivent de nouveaux identifiants. Le brouillon source reste disponible et les permissions inter-organisations s’appliquent à la copie.

### Simulation de dépouillement

Une fois au moins un bulletin fictif ajouté, l’organisateur peut télécharger un CSV UTF-8. Il indique explicitement le périmètre fictif et contient les compteurs agrégés, les résultats simulés par choix, le quorum et les égalités. Le navigateur génère le fichier en mémoire sans utiliser la liste électorale.

La simulation réutilise la structure du brouillon et permet de composer plusieurs bulletins d’essai. Son nombre d’électeurs est fictif et indépendant de la liste électorale enregistrée. Elle affiche les totaux par option, les bulletins blancs séparément, le quorum simulé et les égalités au seuil de classement. Un bulletin d’essai ordinaire demande au moins un choix dans chaque poste ou question. Ce comportement de recette ne fixe pas la règle d’abstention du futur protocole. Les seuls agrégats sont conservés en mémoire dans la page. Ils disparaissent au rechargement et ne donnent lieu à aucun envoi, ouverture ou résultat officiel.

### Présentation du scrutin

La migration `20261204000800_election_draft_identity.sql` permet d’adapter le nom d’affichage, la couleur et l’adresse d’assistance au brouillon. Chaque champ vide reprend indépendamment le réglage de l’organisation. Les aperçus du bulletin et des communications utilisent cette présentation. L’adresse reste informative et n’affecte pas le transport e-mail.

### Communications du scrutin

La recette isolée ajoute un essai de livraison vers Mailpit, uniquement avec le sandbox Supabase local et `BACKOFFICE_TEST_MAIL_URL` sur loopback. Le serveur envoie le texte en cours de rédaction à une adresse fictive fixe et interdit les redirections HTTP. La recette navigateur lit ensuite le message capturé pour vérifier son objet et son contenu. Cette voie locale est indépendante de la livraison des communications électorales par un prestataire.

L’aperçu propose un fichier `.eml` en texte brut pour relire l’objet et le corps dans un client de messagerie. Le fichier est généré localement, utilise une adresse fictive et ne contient aucun destinataire ni lien d’accès généré.

La migration `20261204000600_election_draft_messages.sql` ajoute les brouillons de messages par scrutin, type et langue. Les modèles d’invitation, de rappel et d’annonce de résultats sont disponibles en français et en anglais. L’organisateur peut modifier l’objet et le corps, reprendre le texte par défaut et prévisualiser les variables du scrutin et de l’organisation. L’aperçu utilise du texte et un bouton factice, sans lien d’accès actif, destinataire ni appel au transport d’e-mail. La recette d’envoi et les événements de déclenchement restent à intégrer.

### Règles du brouillon

Un gestionnaire peut consigner le quorum facultatif, autoriser le bulletin blanc, préciser son effet sur le quorum et choisir une règle de départage. L’estimation se base sur la liste éligible actuelle, avec arrondi supérieur. Le calcul officiel doit utiliser la liste gelée. La règle de départage documentée exige une instruction. Les règles partagent le contrôle de concurrence des autres informations du scrutin. La migration `20261204000400_election_draft_rules.sql` ajoute les champs et leurs contraintes. Cette configuration n’ouvre ni le vote, ni le dépouillement, ni le second tour.

### Liste électorale du brouillon

La recherche d’adresses couvre toute la liste et renvoie jusqu’à dix correspondances, chacune avec un lien vers sa ligne. Le fragment recherché est transmis dans le formulaire et ne figure pas dans l’URL. La liste peut être filtrée par éligibilité. Une correction d’adresse conserve l’identifiant et l’éligibilité de l’électeur, refuse les doublons et contrôle la révision avant d’écrire.

La migration `20261204000300_election_draft_voters.sql` ajoute une liste par scrutin avec une adresse et un statut d’éligibilité. Les gestionnaires peuvent saisir une adresse, coller plusieurs lignes ou ouvrir un CSV UTF-8 à une colonne `email`. Le contrôle affiche les lignes invalides avant l’import, puis le rapport indique les ajouts et les doublons ignorés. Un import est limité à 250 lignes. Une réimportation conserve l’éligibilité existante. Aucun e-mail n’est expédié lors de la préparation.

La liste est paginée et l’éligibilité est modifiable dans un brouillon. L’isolation et l’import répété ont été vérifiés dans les 27 assertions de la suite des brouillons sous PostgreSQL embarqué. La recette Supabase authentifiée reste à exécuter.

### Postes et questions

Sur un bulletin vide, l’organisateur peut appliquer le modèle poste unique, bureau ou consultation Oui/Non. Les intitulés sont initialisés dans la langue de l’interface, puis restent modifiables dans le brouillon. Le modèle bureau crée les quatre fonctions de base. Le modèle Oui/Non crée une question et ses deux réponses dans la même transaction. La base refuse d’appliquer un modèle à un bulletin qui contient déjà des éléments. Les scénarios SQL couvrent ces cas et l’impossibilité d’utiliser un modèle dans une autre organisation.

L’aperçu affiche les titres et choix enregistrés dans l’ordre du bulletin. Une sélection d’essai est conservée seulement dans l’état de la page et ne transmet aucune donnée. La liste de contrôle signale le calendrier incomplet, les questions sans assez de choix et les limites de sélections ou de sièges incompatibles avec la configuration actuelle. Cette liste aide à relire le brouillon. La validation de l’éligibilité et de la publication relève de contrôles serveur distincts.

La migration `20261204000200_election_draft_choices.sql` ajoute les candidatures par poste et les options par question. Le nom d’affichage suffit. La description est facultative, le nom et la position sont uniques au sein du poste ou de la question, et un même nom peut être utilisé dans plusieurs postes. La modification et la suppression ne s’appliquent qu’aux brouillons et contrôlent la révision. Les 22 assertions du fichier `supabase/tests/election_drafts.test.sql` ont été exécutées sur PostgreSQL embarqué avec des schémas Auth et Storage simulés.

OpaVote regroupe plusieurs postes ou questions dans une même élection. ElectionBuddy configure chaque partie du bulletin indépendamment. Ces références motivent un modèle commun pour un poste unique, un bureau complet ou une consultation, avec l’ordre, le nombre de sièges et le maximum de sélections propres à chaque poste. La migration `20261204000100_election_draft_contests.sql` crée ce modèle pour les brouillons. Les tests SQL couvrent notamment le refus d’un siège pour une question et l’isolation entre organisations. Dans un brouillon enregistré, la section « Postes et questions » permet d’ajouter, de modifier et de retirer des éléments et de choisir leur ordre. L’ordre est unique dans le bulletin. Les modifications et suppressions vérifient la dernière révision connue. Le dépouillement reste à intégrer. [OpaVote](https://opavote.com/help/online-elections) · [ElectionBuddy](https://electionbuddy.com/features/election-customization/)

La préparation du bulletin est indépendante du protocole de vote. Belenios documente les rôles de l’autorité de justificatifs et des autorités de dépouillement ainsi que les limites de son protocole. L’ouverture d’un scrutin réel reste soumise à l’évaluation du protocole et à l’audit indépendant. [Fonctionnement de Belenios](https://www.belenios.org/howitworks.html) · [Limites documentées](https://www.belenios.org/caveats.pdf)

L’espace organisateur propose une action de création et une liste de brouillons à reprendre. Une date saisie seule indique la borne qu’il reste à définir. Dans le détail, le panneau de préparation reflète le titre et le calendrier enregistrés ainsi que les postes, les règles et le nombre d’électeurs éligibles. L’ouverture d’un scrutin reste soumise aux validations du cahier des charges.

1. Se connecter comme A. Créer un brouillon avec un titre, puis ouvrir son détail.
2. Modifier son titre ou ses dates, enregistrer, recharger et retrouver les valeurs.
3. Copier l’URL directe du brouillon, se déconnecter et se connecter comme B.
4. Vérifier que le brouillon est absent de la liste B et que l’accès direct renvoie 404.
5. Exécuter `supabase test db` pour vérifier l’interdiction d’écriture d’une organisation à l’autre. Le test SQL vérifie également la lecture, l’écriture légitime, la validation des dates et l’accès anonyme.
6. Pour lancer le scénario Playwright, installer Chromium avec `pnpm exec playwright install chromium`, démarrer la pile de test avec `supabase start`, puis exécuter `node scripts/verify-backoffice.mjs`. Le script requiert le binaire `supabase` dans le `PATH`. Il lit la configuration de la pile locale, applique la migration, prépare les deux comptes et lance le test sur un serveur Next neuf. Il génère un mot de passe de test si `BACKOFFICE_DEMO_PASSWORD` est absent et réinitialise celui des deux comptes fictifs.

## Mails

Gmail relève du S29. Les trois variables OAuth figurent dans l’environnement local. L’URI de callback doit correspondre exactement à celle enregistrée dans Google Cloud. Le consentement, les jetons obtenus pendant ce flux et un envoi de test restent à vérifier. Le parcours de brouillon utilise Supabase Auth avec des comptes locaux précréés.

## Limite de validation sur ce poste

Les assertions de persistance et d’isolation ont été exécutées avec PostgreSQL embarqué, en simulant l’identité SQL de chaque profil. La connexion Supabase complète et l’essai navigateur du parcours authentifié attendent la pile Supabase locale. Docker et la CLI Supabase ne sont pas disponibles sur ce poste.
