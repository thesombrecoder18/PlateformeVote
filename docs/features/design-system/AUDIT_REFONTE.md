# Audit et refonte de PlateformeVote

## Périmètre et critères

L’application avait deux écrans publics, l’accueil et le catalogue de composants, déclinés en français et en anglais. Le cahier des charges prévoit ensuite un portail institutionnel complet, l’espace électeur et les backoffices. Les parcours de gestion et de vote restent dans leurs sprints respectifs. Le S05 fournit les tables d’organisation, les droits SQL restrictifs et un résolveur serveur qui reste à intégrer aux parcours protégés.

L’accueil doit expliquer la démonstration et proposer des actions réelles. Le catalogue doit rester accessible au clavier et compréhensible sur petit écran. L’application doit exposer un manifeste et des icônes et afficher un repli hors ligne dans la langue du parcours. Les règles électorales, les données et les migrations existantes constituent les contrats à préserver.

## Revue initiale

| Domaine | Constat | Traitement |
| --- | --- | --- |
| Sécurité des dépendances | L’audit des dépendances de production signalait 50 avis, dont 5 critiques et 16 élevés. | Mise à niveau ciblée de Next, next-intl, Supabase JS, PostCSS et Sharp. Suppression de Zod, sans import dans le dépôt. |
| Permissions | Les quatre nouvelles tables S05 forcent la RLS avec accès privilégié côté serveur. Les contrôles par utilisateur et par organisation nécessitent les parcours S06 et S07. | Conservation des contrats et vérification de typage des adaptateurs avec les dépendances mises à niveau. |
| Sessions | Le client navigateur lisait les variables publiques indirectement et le middleware ignorait les en-têtes de non-mise-en-cache fournis lors de l’écriture des cookies. | Accès statique aux trois variables publiques pour l’inlining Next.js. Propagation des directives de cache avec les cookies de session. |
| Accueil | Une page de bootstrap mettait en avant l’horloge et les paramètres de développement. Le sélecteur de langue était accessible seulement depuis le catalogue. | Navigation commune, état de démonstration, présentation du produit et aide d’installation. L’alerte de configuration locale reste disponible. |
| Catalogue | Les composants et leurs états existaient, mais la navigation se fondait dans le contenu et les deux pages avaient des en-têtes différents. | Sommaire latéral sur grand écran, sommaire horizontal sur mobile, sections titrées et présentation commune. |
| Accessibilité | Des contrastes étaient vérifiés par Vitest. Les tests navigateur vérifiaient seulement la présence de main. | Mesures de contraste des tokens, navigation au clavier, restauration du focus du dialogue natif, axe et contrôle des largeurs. |
| Performance | La police Inter était téléchargée au build. Le middleware tentait une consultation Supabase pour les pages publiques et le layout envoyait les dictionnaires au navigateur. | Polices système, image locale optimisée, pages publiques indépendantes de la session Supabase et traductions résolues côté serveur. |
| PWA | Aucun manifeste, aucune icône d’installation et aucun écran hors connexion. | Manifeste App Router, icônes PNG et worker en production. Seuls deux documents statiques de repli sont mis en cache par le worker. |

## Recherche et décisions

- **Parcours civiques.** Vote.gov structure son guide autour de tâches et distingue les contextes des utilisateurs. Le Government Service Manual et USWDS privilégient une navigation claire, des libellés explicites et les parcours mobiles. L’accueil sépare la présentation, la démonstration et l’aide d’installation. [Vote.gov](https://vote.gov/guide-to-voting) · [GOV.UK Service Manual](https://www.gov.uk/service-manual/design) · [USWDS](https://designsystem.digital.gov/accessibility/)
- **Composants.** shadcn/ui fournit des composants dont le code peut être adapté, notamment le regroupement des champs et erreurs. Radix et Base UI documentent le focus et le clavier. React Aria ajoute des comportements et l’internationalisation pour des contrôles sophistiqués. Deux pages publiques simples sont couvertes par la base actuelle et les éléments HTML natifs. Les bibliothèques restent des références pour les futurs contrôles complexes. [shadcn/ui](https://ui.shadcn.com/docs) · [Radix](https://www.radix-ui.com/primitives/docs/overview/accessibility) · [Base UI](https://base-ui.com/react/overview/accessibility) · [React Aria](https://react-aria.adobe.com/)
- **Mouvement.** Motion gère notamment les animations de disposition et les gestes. Les écrans actuels utilisent des interactions CSS de survol et de focus, avec la préférence de mouvement réduit déjà présente dans le projet. [Motion](https://motion.dev/docs/react) · [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)
- **Ingénierie assistée par IA.** Le MCP Figma devient pertinent avec une maquette et des tokens maintenus dans Figma. Le MCP de shadcn sert à explorer un registre lorsque son contenu correspond à la stack. Ici, le catalogue du dépôt, les captures et axe dans Playwright forment une boucle de validation reproductible. Vercel AI Elements est destiné aux interfaces conversationnelles. Le portail ne prévoit aucun service IA au runtime. [Figma MCP](https://developers.figma.com/docs/figma-mcp-server/) · [shadcn MCP](https://ui.shadcn.com/docs/mcp) · [AI Elements](https://vercel.com/changelog/introducing-ai-elements) · [Playwright](https://playwright.dev/docs/accessibility-testing)
- **PWA.** La documentation Next.js fournit le point d’entrée du manifeste et le cycle d’installation. Le service worker intercepte uniquement les navigations GET de même origine et effectue une requête réseau avec repli vers un écran générique lorsque la connexion échoue. [PWA avec Next.js](https://nextjs.org/docs/app/guides/progressive-web-apps)

## Direction artistique

Le portail associe des surfaces papier, des verts d’encre et forêt et une photographie éditoriale centrée sur le geste de participation. Georgia porte les grands titres et la pile système rend les textes et les contrôles sans téléchargement de police. La photographie locale est décorative. Les actions, les titres et le libellé de démonstration portent l’information. Le catalogue emploie les mêmes couleurs, boutons et repères de navigation.

## Politique hors ligne

Le service worker s’enregistre avec le build de production sur HTTPS ou localhost. L’écran générique permet de retourner à l’accueil une fois la connexion rétablie. Cache Storage contient les deux pages de repli préchargées. Les réponses authentifiées, paramètres d’organisation, sessions et bulletins restent hors de ce cache. Aucune file de synchronisation n’est créée.

## Lancement

Exécuter `pnpm install` puis `pnpm dev` et ouvrir `/fr` ou `/en`. Pour vérifier le manifeste et le hors ligne, utiliser `pnpm build` puis `pnpm start`. Les tests navigateur utilisent un serveur de production sur le port 3100. Installer Chromium via `pnpm exec playwright install chromium` ou sélectionner un navigateur Chromium installé avec `PLAYWRIGHT_BROWSER_CHANNEL`, puis lancer `pnpm test:e2e`.

## Résultats de validation

- Build de production, TypeScript strict, ESLint, 25 tests Vitest et 9 tests Playwright réussis.
- Playwright sur Edge Chromium à 320, 390, 768, 1024 et 1440 px. Aucun débordement horizontal sur les quatre routes.
- Axe sur les quatre routes FR/EN sans violation détectée par les règles WCAG activées. Le clavier, le retour du focus et la navigation bilingue ont été testés.
- Inspection des captures de l’accueil sur bureau et mobile, du catalogue et du dialogue. Le cadrage mobile et le libellé du sélecteur de langue ont été ajustés après vérification.
- Manifeste relevé dans l’en-tête HTML par Edge, zéro erreur d’installabilité signalée avec un profil de test et service worker actif. La suite coupe l’accès à l’origine, vérifie les replis FR/EN et rétablit la navigation.
- L’analyse des 22 ressources statiques du build client n’a retrouvé aucune des clés privées configurées. L’audit du registre de dépendances de production est passé de 50 avis à zéro.
- Les mises à niveau de Playwright, Vitest et Vite et les corrections transitives ont ramené l’audit des dépendances de développement à zéro avis.

## Performances mesurées

| Indicateur | Build avant refonte | Build refondu |
| --- | ---: | ---: |
| JavaScript initial de l’accueil | 109 kB | 111 kB |
| JavaScript initial du catalogue | 117 kB | 114 kB |
| JavaScript partagé | 105 kB | 102 kB |
| Middleware serveur | 79 kB | 105 kB |

Le build historique utilisait Next 15.1.0. Le build refondu utilise Next 15.5.29 et des adaptateurs mis à niveau. Les différences de taille intègrent ces changements de versions.

Sur localhost dans Edge, sans limitation réseau, une passe a mesuré un LCP de 404 ms sur l’accueil bureau et 100 ms avec une fenêtre de 390 px, avec un CLS de 0 sur les deux. La photo transférée occupait environ 42 kB sur bureau et 19 kB en largeur mobile. Les temps de chargement avant refonte, l’INP et les données terrain restent à mesurer.

## Limites

La validation couvre le sandbox et les routes disponibles dans le dépôt. Les parcours de vote et les backoffices restent à réaliser selon la feuille de route. Les lecteurs d’écran et l’installation sur des appareils physiques iOS et Android restent à vérifier. S05 attend toujours la validation pgTAP sur une pile Supabase locale.
