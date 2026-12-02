# Systeme de conception
## Statut: implemented
## Objectif
Base visuelle commune : tokens, composants accessibles, page de demonstration
## Sprints: S02
## Perimetre
Tokens, boutons, champs, labels, alertes, badges, dialogue, tableau, navigation, lien d evitement.
Les quatre experiences (public, electeur, backoffice organisation, backoffice central) restent distinctes. Ce socle ne les uniformise pas.
## Acteurs et permissions
Aucun. Pas de donnee metier.
## Parcours et workflows
Le portail /[locale] utilise l en-tete et la navigation bilingues. Le catalogue /[locale]/design est accessible avec pnpm dev. Il propose un sommaire et les etats des composants. Les builds de production repondent 404 sur cette route.
## Etats et transitions
Bouton indisponible, champ en erreur, alertes info/succes/avertissement/danger, tableau vide, dialogue ouvert ou ferme.
## Regles metier
Aucune regle electorale. Voir docs/product/CAHIER_DES_CHARGES_COMPLET.md section 22.
## Donnees et confidentialite
Exemples synthetiques uniquement. La banniere SANDBOX NON_PRODUCTION reste visible.
## API et actions serveur
Aucune.
## Securite et menaces
Pas de secret, pas de journal, pas de donnee electorale.
## Audit et notifications
Sans objet.
## Internationalisation
FR et EN. Voir ADR-0005.
## UI/UX et responsive
WCAG 2.2 AA comme cible de conception, sans certification.
Palette : encre #172E25, vert foret #245C3F, papier #F9F7F0, bordure decorative #DCE4D8, bordure de controle #6A8073, accent chaud #D49A43.
L accent chaud est reserve aux decorations et a l exemple sur le fond encre.
Titres editoriaux Georgia, texte et controles en police systeme. Espacements et rayons : echelle Tailwind.
Connexion : formulaire et photographie sur ordinateur, formulaire seul sur mobile. Le controle d affichage du mot de passe utilise une icone, un nom accessible et une cible de 44 px.
Sur le portail, le contexte de demonstration apparait en texte courant sous les actions principales. Les etapes utilisent une liste ordonnee avec des filets et la navigation utilise des libelles directs.
Le logo de base associe un bulletin coche a une urne. Le meme signe creme sur vert foret s utilise dans l en-tete, le favicon et les icones PWA, avec une version adaptee au recadrage.
Liens soulignes, cibles tactiles d au moins 44 px, focus visible, mouvement reduit si prefers-reduced-motion.
Tableau : table a partir de md, cartes en dessous.
## Tests attendus
Contraste des paires de tokens, alignement FR/EN, associations label/erreur, roles alert et status, dialogue, tableau vide.
## Criteres d acceptation
Voir docs/roadmap/sprints/SPRINT-02.md.
## Dependances et ADR
ADR-0001, ADR-0005. Aucun ADR de palette : la palette reste exploratoire.
## Questions ouvertes
Voir [audit et refonte](AUDIT_REFONTE.md) pour la recherche de references et les preuves de validation.
