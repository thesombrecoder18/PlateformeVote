# Backoffice central

## Espace de travail

L’administration possède une structure dédiée. La connexion et le MFA utilisent la même identité visuelle que l’espace administratif. La navigation complète apparaît après contrôle du rôle central et de la session AAL2.

- `/fr/administration/vue-ensemble` relie les volumes de dossiers par étape aux files filtrées et affiche l’activité récente.
- `/fr/administration/organisations` permet de rechercher les organisations enregistrées et de filtrer leur statut, y compris après la clôture du dossier d’entrée. Les lectures globales du registre utilisent une projection serveur limitée après contrôle du rôle central et du MFA.
- `/fr/administration/activite` présente la chronologie métier d’onboarding, son auteur quand il est connu et le dossier concerné.

- `/fr/administration` affiche la file paginée avec recherche par organisation, représentant ou e-mail, filtre par statut et tri de dépôt. Les paramètres sont conservés au retour d’un dossier.
- `/fr/administration/demandes/<id>` regroupe les informations du dossier, le téléchargement privé, l’historique et les décisions autorisées.
- `/fr/administration/administrateurs` liste les comptes centraux et permet l’invitation et la révocation. `/fr/administration/profil` expose le nom affiché et l’état de sécurité de la session.

Les mêmes routes existent en anglais sous `/en`. L’ancienne URL avec `?tab=administrateurs` redirige vers l’écran dédié. La file charge uniquement les colonnes utiles. Le dossier charge l’historique et l’état d’envoi à la demande. Ces lectures et les actions existantes gardent les contrôles Supabase et RLS.

La navigation latérale, les statuts textuels et les états vides s’appuient sur les principes des références ci-dessous. La table native et les dialogues HTML couvrent le besoin sans ajouter de dépendance UI. [Atlassian Design System](https://atlassian.design/components/navigation-system/layout/usage) · [GOV.UK Design System](https://design-system.service.gov.uk/components/)

Le journal reprend la présentation par date, acteur, action et cible. Il exploite l’historique métier de PlateformeVote, distinct des journaux Supabase Auth. La suspension et la reprise restent à traiter avec un circuit documenté de double validation. Le suivi des incidents, de la santé des scrutins et de la livraison globale dépend de sources opérationnelles à intégrer. [Journal GitHub](https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/reviewing-the-audit-log-for-your-organization) · [Audit Auth Supabase](https://supabase.com/docs/guides/auth/audit-logs)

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
