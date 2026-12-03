# ADR-0004 : Authentification et permissions

## Statut
Accepte - 2026-11-03

## Decision

Authentification invitation-only via Supabase Auth.
Cinq roles predefinis avec permissions granulaires.
MFA TOTP obligatoire pour les comptes sensibles.

## Cinq roles

1. Super administrateur de plateforme
2. Administrateur d organisation
3. Gestionnaire electoral
4. Auditeur (lecture seule)
5. Electeur

Pas de role Responsable de scrutin : ses responsabilites sont
exprimees par des permissions granulaires assignables.

## Permissions granulaires

Les permissions sont stables, documentees et testees cote serveur.
Elles ne sont pas seulement masquees cote client.
Un utilisateur ne peut pas s attribuer des permissions superieures.

## MFA

Obligatoire pour le super administrateur de plateforme et pour les actions électorales sensibles à leur mise en service.
L’accès au backoffice d’organisation et aux brouillons est possible sans enrôlement MFA. Un facteur déjà vérifié reste exigé à la connexion.
Auditeur selon niveau d acces.
Electeur : facultatif ou configurable par organisation.

## Consequences

- Pas d inscription publique classique
- Invitations avec tokens a usage unique et duree limitee
- Verification du niveau d assurance de session cote serveur
- Permissions verifiees en base (RLS) et dans les services

## Inscription d’un espace et administration centrale

Les rôles centraux sont conservés dans un registre Supabase indépendant des adhésions aux organisations. Une opération centrale vérifie la présence d’un compte actif et le niveau AAL2. Une fonction réservée au rôle service prépare une première invitation avant le premier administrateur actif.

Une invitation lie une empreinte SHA-256 d’un code aléatoire de 192 bits à une adresse vérifiée et, pour l’accès d’organisation, à un tenant. La consommation et l’attribution de l’adhésion partagent une transaction et verrouillent l’invitation. La politique RLS d’adhésion vérifie le second facteur pour les comptes qui en ont déjà enregistré un. Les confirmations par e-mail utilisent un formulaire POST et transmettent le code dans le fragment de l’URL, hors de la requête HTTP de navigation.
