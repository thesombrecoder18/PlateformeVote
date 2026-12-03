# Backoffice central

## Demandes d’espace et comptes administrateur

Le parcours FR/EN est disponible derrière `WORKSPACE_ONBOARDING_ENABLED`. Seuls les super administrateurs actifs avec une session Supabase Auth AAL2 accèdent à la file ou au registre des administrateurs. L’activation d’un rôle est liée à l’adresse confirmée de l’invitation. Le registre permet d’inviter et de révoquer des administrateurs. Le dernier compte actif ne peut pas être révoqué dans la plateforme.

Pour initialiser le premier compte après la migration, utiliser un fichier d’environnement propre à la cible et une adresse désignée pour l’administration. Le script est réservé à la première activation. Tant que l’invitation n’a pas été acceptée, le relancer remplace le code précédent.

```sh
node --env-file=.env.test scripts/bootstrap-platform-admin.mjs adresse@exemple.com --send
```

Configurer au préalable l’URL de la cible Supabase, sa clé serveur, l’adresse d’envoi Brevo, la clé Brevo et `WORKSPACE_PUBLIC_URL`. Vérifier dans Supabase que l’inscription publique est désactivée et que l’enrôlement et la vérification TOTP sont activés. Le compte accepte le lien, confirme sa boîte e-mail, définit son mot de passe et configure le MFA avant d’ouvrir l’administration.

Critères d’acceptation de cette tranche : file et registre refusés sans AAL2, décisions motivées avec historique, tentative de révocation du dernier administrateur refusée, option de renvoi et état d’envoi visibles après provisionnement. Les contrôles sont exercés dans `supabase/tests/workspace_onboarding.test.sql`.

## Statut : première tranche implémentée, validation Supabase Auth en attente
## Objectif
Supervision, organisations, incidents, securite, config globale
## Sprints: S10
## Perimetre
Voir cahier des charges docs/product/CAHIER_DES_CHARGES_COMPLET.md
## Acteurs et permissions
A definir lors du sprint concerne.
## Parcours et workflows
A definir lors du sprint concerne.
## Etats et transitions
A definir lors du sprint concerne.
## Regles metier
Voir docs/product/CAHIER_DES_CHARGES_COMPLET.md pour les regles validees.
## Donnees et confidentialite
A documenter lors du sprint concerne.
## API et actions serveur
A definir lors du sprint concerne.
## Securite et menaces
Voir docs/security/SECURITY_BASELINE.md et THREAT_MODEL.md.
## Audit et notifications
Journaux sans contenu de bulletin ni choix de vote.
## Internationalisation
FR et EN obligatoires. Voir ADR-0005.
## UI/UX et responsive
WCAG 2.2 AA cible. Mobile-first pour l espace electeur.
## Tests attendus
Tests fonctionnels, RLS, acces refuse, FR/EN, etats.
## Criteres d acceptation
A definir avant demarrage du sprint.
## Dependances et ADR
Voir docs/architecture/adr/.
## Questions ouvertes
A preciser lors du sprint.
