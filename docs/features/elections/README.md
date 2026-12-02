# Backoffice des scrutins en sandbox

## Périmètre et décisions

Le dépôt fournit Supabase SSR, les organisations, le resolveur tenant et le socle FR/EN. Cette tranche ajoute les adhésions de gestionnaires et les brouillons persistés. Les politiques d’organisation et de scrutin se fondent sur l’identité Supabase et l’adhésion de la personne. Une organisation suspendue ou absente est invisible. La sélection de l’espace se fait parmi les adhésions autorisées. Une URL ou un UUID sert de filtre après cette sélection. Les actions revérifient les droits et l’état avant l’écriture. Toutes les lectures et mutations ordinaires utilisent la session utilisateur et RLS.

Le rôle gestionnaire électoral et le rôle administrateur d’organisation couvrent cette tranche locale. Aucune route de vote, de publication, d’audit ou de gestion des membres n’est ouverte. Les permissions granulaires, les invitations réelles et les exigences MFA restent à intégrer avant toute exposition du backoffice.

La liste est l’écran d’arrivée. Une page dédiée porte le formulaire et son état enregistré. Le titre suffit pour créer un brouillon, les dates calendaires sont facultatives. Le statut est imposé par la base. L’horodatage de dernière modification protège contre l’écrasement silencieux entre deux onglets. La soumission suspend le bouton en cours d’écriture et une nouvelle tentative de création identique peut retrouver son enregistrement.

Les composants de formulaire et boutons existants restent le socle. Stripe inspire la navigation par ressources. La référence shadcn/ui aide à rapprocher labels et erreurs. Une liste à filets et un formulaire sans graphique privilégient la lecture des titres et des dates. Base UI ou une bibliothèque de tableaux pourront être évaluées lorsque la complexité des contrôles le justifiera. Playwright vérifie le chemin navigateur et PostgreSQL vérifie les barrières en base. [Stripe Dashboard](https://docs.stripe.com/dashboard/basics) · [shadcn/ui Field](https://ui.shadcn.com/docs/components/radix/field) · [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/nextjs) · [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)

## Démarrage

La [migration SQL unique](../../../supabase/migrations/20261202000200_initial_schema.sql) contient le schéma complet de PlateformeVote. Elle installe les objets manquants sur une base Supabase vide ou déjà passée par S04, S05 ou la migration des brouillons.

Une base suivie par la CLI avec les anciens identifiants de migration nécessite un rapprochement de son historique avant le prochain déploiement CLI. Comparer le schéma et l’historique avant toute réparation. Le fichier SQL ne modifie pas l’historique distant.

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

1. Se connecter comme A. Créer un brouillon avec un titre, puis ouvrir son détail.
2. Modifier son titre ou ses dates, enregistrer, recharger et retrouver les valeurs.
3. Copier l’URL directe du brouillon, se déconnecter et se connecter comme B.
4. Vérifier que le brouillon est absent de la liste B et que l’accès direct renvoie 404.
5. Exécuter `supabase test db` pour vérifier l’interdiction d’écriture d’une organisation à l’autre. Le test SQL vérifie également la lecture, l’écriture légitime, la validation des dates et l’accès anonyme.
6. Pour lancer le scénario Playwright sur la pile locale, définir `BACKOFFICE_E2E=true` et exporter le même `BACKOFFICE_DEMO_PASSWORD` dans le terminal. Lancer `pnpm build` avec la configuration locale, puis `pnpm test:e2e`.

## Mails

Gmail relève du S29. Les trois variables OAuth figurent dans l’environnement local. L’URI de callback doit correspondre exactement à celle enregistrée dans Google Cloud. Le consentement, les jetons obtenus pendant ce flux et un envoi de test restent à vérifier. Le parcours de brouillon utilise Supabase Auth avec des comptes locaux précréés.

## Limite de validation sur ce poste

Les assertions de persistance et d’isolation ont été exécutées avec PostgreSQL embarqué, en simulant l’identité SQL de chaque profil. La connexion Supabase complète et l’essai navigateur du parcours authentifié attendent la pile Supabase locale. Docker et la CLI Supabase ne sont pas disponibles sur ce poste.
