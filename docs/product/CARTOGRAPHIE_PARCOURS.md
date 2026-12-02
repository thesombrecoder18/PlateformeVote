# Cartographie produit et parcours · PlateformeVote

## Décision sur les accueils

Un accueil public bilingue oriente vers deux intentions immédiates. Un représentant d’organisation comprend comment obtenir un espace. Une personne invitée comprend où commencer et quoi faire si son invitation pose problème. Les deux langues partagent la même page et la même structure.

Les trois espaces authentifiés ont chacun un point d’entrée opérationnel. L’électeur arrive sur le scrutin de son invitation, avec une liste filtrée de ses scrutins comme retour naturel. L’équipe d’organisation arrive sur ses dossiers et scrutins à traiter. L’équipe plateforme arrive sur la file des demandes et sur les incidents. L’auditeur utilise les vues en lecture seule de son périmètre. Il n’a pas besoin d’un cinquième espace. Une personne ayant plusieurs rôles doit choisir un contexte autorisé si son invitation, son domaine ou son lien ne suffit pas à le déterminer. Le serveur vérifie toujours identité, tenant, permission, état et portée.

## Publics et accès

| Profil | Besoin et point d’entrée | Responsabilités et données accessibles | Limites |
| --- | --- | --- | --- |
| Visiteur | Accueil, fonctionnement, aide | Consulter les informations publiques et les résultats explicitement publics lorsqu’ils existent | Aucun annuaire d’électeurs, dossier, bulletin ou backoffice |
| Représentant demandeur | Parcours de demande d’espace | Soumettre et compléter le dossier de son organisation, suivre la décision | Aucun espace actif avant approbation et provisionnement |
| Électeur | Invitation individuelle, puis scrutin concerné | Consulter les scrutins auxquels il est éligible, voter selon les règles, consulter les résultats publiés auxquels il a accès | Aucun accès aux listes, aux bulletins d’autrui ou aux actions de gestion |
| Administrateur d’organisation | Tableau de bord de son tenant | Gérer membres, invitations, paramètres et opérations permises | Son tenant, délégations bornées, aucune lecture ordinaire des choix individuels |
| Gestionnaire électoral | Scrutins attribués dans le backoffice organisation | Préparer candidatures, listes et opérations selon les permissions déléguées et l’état | Aucun privilège administratif automatique, portée et échéance vérifiées |
| Auditeur | Vues d’audit autorisées | Lire traces et rapports de son périmètre | Lecture seule, aucun accès ordinaire au contenu du bulletin |
| Super administrateur | File de vérification et supervision plateforme | Examiner les dossiers, décider, provisionner et superviser | Les choix individuels restent protégés, les actions sensibles sont journalisées |

Le représentant demandeur et le visiteur sont des profils de parcours. Les cinq rôles applicatifs sont ceux du cahier des charges. L’éligibilité et l’autorisation sont des conditions distinctes de la simple présence d’un lien.

## Cartographie du produit

Les routes cibles ci-dessous sont indicatives. Elles servent à allouer les responsabilités dans les sprints existants. Les seuls chemins actuellement disponibles sont identifiés comme tels. Le préfixe {locale} vaut fr ou en.

| Page ou état | Route | Public et accès | Contenu, action et suite | Décision |
| --- | --- | --- | --- | --- |
| Entrée PWA | / | Tout public | Négocie la langue et redirige vers l’accueil | Conserver |
| Accueil | /{locale} | Tout public | Identité, périmètre sandbox et orientation vers organisation ou invitation | Refondu |
| Solutions et fonctionnement | /{locale}#organiser | Public, représentant, équipe | Comprendre les étapes et les préconditions. La future demande prend le relais dès sa livraison | Fusion initiale avec l’accueil. Pages dédiées selon S11 |
| Participation | /{locale}#participer | Électeur et public | Comprendre le rôle de l’invitation et trouver une aide en cas de lien absent ou expiré | Créé sur l’accueil. L’invitation mènera au scrutin dans l’espace protégé |
| Aide, sécurité et installation | /{locale}#aide | Tout public | FAQ contextualisée, limites sandbox et installation | Créé sur l’accueil. Approfondissement S11 |
| Catalogue et dialogue de démonstration | /{locale}/design | Développement local | Tester composants, champs, alertes, tableaux, focus et dialogue | Déplacé hors navigation. Réponse 404 en production |
| Introuvable | /{locale}/chemin-inconnu | Tout public | Erreur localisée et lien vers l’accueil. Même repli pour le catalogue en production | Créé |
| Hors connexion | /offline-fr.html, /offline-en.html | Tout public après installation du worker | Retour à l’accueil lorsque le réseau revient | Conserver |
| Manifeste et service worker | /manifest.webmanifest, /sw.js | Ressources publiques | Installation et repli hors connexion | Conserver |
| À propos, contact, sécurité détaillée, confidentialité et mentions | Routes éditoriales à définir | Tout public | Informations vérifiées, canal de contact et politiques approuvées | À créer en S11 |
| Demande d’espace et suivi | /{locale}/demande-espace | Demandeur, suivi contrôlé | Dossier simple ou détaillé → réception → revue → compléments ou décision. Une approbation déclenche le provisionnement | S12–S14 |
| Connexion, récupération, invitation, MFA et sessions | /{locale}/connexion et routes d’identité dédiées | Personne invitée ou compte autorisé | Valider le lien ou les identifiants → contrôles de contexte → destination d’origine. Renouveler les accès expirés et révoquer les sessions | S07–S09 |
| Accueil électeur et détail du scrutin | Espace électeur du tenant | Électeur authentifié et éligible | Scrutins disponibles, calendrier, règles, candidatures, état, accès à l’action si autorisée | S17–S24 |
| Bulletin, confirmation et preuve | Parcours du scrutin dans l’espace électeur | Électeur éligible, scrutin ouvert | Choisir → vérifier → transmettre une fois → afficher preuve ou état fiable. Une perte réseau ne doit pas transformer une incertitude en succès | S22–S24, validation du protocole et audit avant usage réel |
| Résultats, publication et second tour | Page de résultats par scrutin | Visibilité définie par scrutin | Consulter, contrôler et publier selon permission. Second tour lié au premier | S25–S27 |
| Accueil organisation, membres et paramètres | Backoffice organisation | Administrateur ou gestionnaire autorisé, tenant vérifié | Afficher tâches et alertes, gérer espace et délégations selon permission | S15–S16 |
| Pilotage des scrutins | Backoffice organisation, détail et sous-vues | Équipe habilitée sur le scrutin | Créer, préparer règles, candidats et liste → revue → planifier et piloter → clôturer et publier | S17–S27 |
| Accueil central et revue des dossiers | Backoffice plateforme | Super administrateur, MFA | Traiter demandes et compléments, consulter décisions et état du provisionnement | S10, S13–S14 |
| Notifications et communication | Vues contextualisées dans les espaces | Destinataire ou opérateur autorisé | Lire les notifications, gérer modèles et envois autorisés, suivre leurs états | S28–S30 |
| Audit, rapports, exports et supervision | Vues des backoffices selon périmètre | Auditeur et administrateurs autorisés | Consulter les traces ou exporter selon permission. Masquer les données non nécessaires | S31–S33 |

## États à traiter aux frontières

- Le portail actuel couvre l’orientation, le lien introuvable, l’absence de canal métier opérationnel et le repli réseau. Les actualités, contacts et mentions doivent utiliser du contenu et des canaux validés. L’accueil ne collecte ni formulaire ni identifiant.
- Une invitation future doit distinguer les états exploitables sans exposer l’existence d’un compte à un tiers. Session expirée, accès refusé et contexte ambigu mènent vers une reprise maîtrisée. Une tentative de changer de tenant exige une nouvelle vérification d’autorisation.
- Un dossier d’organisation distingue brouillon, envoi, revue, demande de compléments, décision et activation. Les validations serveur, journaux et mécanismes de reprise accompagnent chaque mutation.
- Un scrutin distingue absence de scrutin, échéance, suspension, clôture et publication. Les accès aux résultats suivent la règle de visibilité configurée. Le réseau est requis pour le vote et la synchronisation hors ligne est exclue.
- Les vues d’équipe doivent présenter des listes vides et erreurs récupérables, avec actions et compteurs dérivés des données autorisées. Les brouillons d’interface ne simulent ni dossier traité, ni invitation envoyée, ni vote accepté.

## Choix de l’accueil et du catalogue

Le titre nomme le métier. La première action présente l’organisation d’un scrutin et la seconde conduit vers l’aide aux personnes invitées. Les trois étapes exposent les dépendances entre approbation, préparation et invitation. La FAQ concentre les réponses pratiques et l’installation PWA. Le portail réutilise la photo et le logo du projet. Des chiffres, témoignages ou coordonnées attendront une source réelle.

Le catalogue est l’atelier des développeurs et designers. Son dialogue et ses données sont des exemples de comportement. Il reste accessible localement via pnpm dev. L’accès direct sur un build de production reçoit une réponse 404 générée côté serveur. Cette séparation évite une nouvelle dépendance et conserve les tests de composants.

## Références consultées

- ElectionBuddy sépare le parcours de l’électeur de celui de l’administrateur et explique la récupération d’une invitation. PlateformeVote reprend l’orientation contextuelle, avec son modèle d’accès sur invitation et d’approbation des organisations. [Accès au bulletin](https://electionbuddy.com/accessing-your-ballot/?lang=id) · [Inscription administrateur](https://secure.electionbuddy.com/register)
- Helios expose clairement sa proposition de valeur. Les garanties de vérifiabilité annoncées par Helios dépendent de son propre protocole. PlateformeVote formule ici ses conditions de mise en service. [Helios](https://vote.heliosvoting.org/)
- Vote.gov organise l’aide selon les situations concrètes des électeurs. Le portail transpose cette approche au lien manquant et au contact avec l’organisation. [Vote.gov](https://vote.gov/guide-to-voting)
- Le Service Manual GOV.UK aide à séparer orientation, contenu de service et transaction. Les pages publiques expliquent les démarches jusqu’à ce que leurs services authentifiés ou contrôlés soient disponibles. [GOV.UK](https://www.gov.uk/service-manual/design)

## Dépendances et priorité

Validation S05, isolation S06 et identité S07–S09 précèdent les espaces protégés. Les demandes, décisions et activations suivent S12–S14. Le vote réel exige un protocole validé et un audit indépendant. Les pages publiques complémentaires et les états métier sont cartographiés ci-dessus pour les sprints qui les portent.
