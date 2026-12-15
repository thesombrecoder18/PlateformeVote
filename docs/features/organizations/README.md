# Organisations et demandes

## Équipe de l’organisation

Avec l’invitation publique activée, la page Équipe permet aux administrateurs d’inviter un gestionnaire par e-mail. L’acceptation exige un compte dont l’adresse vérifiée correspond à l’invitation. Les liens sont à usage unique et un administrateur ayant perdu son rôle ne peut plus faire accepter ses invitations d’équipe. Les invitations d’origine du responsable d’organisation et de l’administration centrale gardent leur parcours. L’envoi aux destinataires réels reste désactivé dans le sandbox local.

Les administrateurs peuvent consulter les membres existants de leur organisation active et passer un autre membre entre les rôles administrateur et gestionnaire de scrutin. Un administrateur ne peut pas modifier son propre rôle. La transaction vérifie le rôle attendu du membre, l’appartenance de l’administrateur et le niveau d’assurance Auth, puis consigne le changement de rôle. Le journal d’administration est interne. Ce parcours concerne les membres déjà rattachés à l’organisation.

## Demande, décision et accès à l’espace

Depuis le portail, un représentant renseigne l’organisation, son nom et son adresse e-mail. Le mode détaillé accepte un texte complémentaire et un PDF privé de 1 Mo au maximum. Le dépôt crée un brouillon et envoie un lien de confirmation valable 24 heures. Le brouillon est absent de la file centrale tant que l’adresse n’a pas été confirmée.

La file permet d’ouvrir l’examen, de réclamer des compléments, de refuser avec motif ou d’approuver. La réponse du représentant passe par un lien à usage unique. L’approbation crée le tenant, ses préférences et son espace dans la même transaction. Le slug est stable et dérivé de l’identifiant de la demande. La réservation de sous-domaines reste une étape séparée. Les justificatifs sont privés et leur consultation est auditée. Les liens de téléchargement signés expirent après 30 secondes. Définir et valider la durée de conservation et le processus de purge des dossiers et des PDF avant d’accepter des dossiers réels.

L’approbation et l’activation de l’espace sont regroupées dans un e-mail. Le lien d’activation vérifie l’adresse, permet de définir un mot de passe lors de la première connexion et conduit à l’organisation concernée. Le code de secours permet de redemander un lien si celui du message a expiré. L’invitation d’espace expire après sept jours. Un renvoi remplace le code précédent. L’accès à l’espace d’organisation ne nécessite pas d’enrôlement MFA. Un facteur déjà vérifié reste demandé lors d’une nouvelle connexion. Les actions privées et les pages à jeton utilisent des réponses non mises en cache.

### Validation avant publication

1. Sur une pile Supabase locale réservée aux tests, appliquer les migrations avec `supabase migration up --local`, puis lancer `supabase test db`.
2. Activer le parcours sur cette pile et utiliser des boîtes de test contrôlées. Initialiser un super administrateur de test. Vérifier le parcours e-mail, mot de passe et TOTP.
3. Déposer une demande simple et une demande détaillée fictives. Confirmer la demande détaillée et vérifier que seule celle-ci est visible. Demander un complément, utiliser le lien reçu, puis approuver depuis l’administration.
4. Suivre le lien et la saisie manuelle du code dans deux scénarios. Vérifier l’expiration, le remplacement du code et le refus pour un compte d’une autre adresse. Confirmer que le premier administrateur rejoint uniquement son espace et ne voit pas l’administration centrale.
5. Vérifier la création et la persistance d’un brouillon de scrutin ainsi que l’isolation entre deux organisations. Exécuter les tests navigateur en FR/EN. Contrôler le renvoi en cas d’échec d’envoi.
6. Après validation, appliquer la migration incrémentale à la base Vercel cible, initialiser le premier administrateur nominatif et activer la variable. Conserver le contrôle de publication électorale.

## Statut : parcours initial implémenté, validation intégrée en attente
## Objectif
Portail demande, verification, provisionnement, etats, sous-domaines
## Sprints: S11-S14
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
## Identité de l’organisation

L’administrateur d’une organisation active peut régler le nom d’affichage, la couleur d’accentuation et l’adresse d’assistance depuis son espace. Le nom officiel sert de valeur de repli. Le bulletin et les messages reprennent cette identité dans leurs aperçus. Le choix du texte blanc ou noir sur l’accent vise un contraste d’au moins 4,5:1. L’adresse d’assistance reste informative et ne configure ni l’expéditeur ni l’adresse de réponse. Chaque brouillon peut définir ses propres valeurs sans modifier celles de l’organisation. L’administrateur peut ajouter ou retirer un logo PNG de 128 Kio maximum et de 1 024 pixels au plus sur chaque axe. Le serveur vérifie la structure et les sommes de contrôle des blocs, retire les métadonnées et conserve le logo dans l’identité privée de l’organisation. Les aperçus authentifiés reprennent ce logo sans requête vers une adresse externe.
