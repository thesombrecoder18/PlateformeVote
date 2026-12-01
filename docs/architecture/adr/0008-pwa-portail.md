# ADR-0008 · Portail PWA

## Décision

Le portail public et le catalogue utilisent une navigation bilingue commune et des composants natifs complétés par Tailwind. Le manifeste App Router définit un démarrage à la racine et un affichage autonome. La racine conserve la négociation de langue.

Les métadonnées sont résolues avant la réponse HTML. Le navigateur doit trouver le lien du manifeste dans l’en-tête du document pour détecter l’installation.

En production, le service worker charge deux documents HTML statiques dans Cache Storage. Il essaie le réseau pour les navigations GET de même origine. Si la requête échoue, il sert le document correspondant à la langue du chemin. Il laisse passer les autres requêtes. Le vote et les autres actions authentifiées nécessitent le réseau.

## Conséquences

- Cache Storage ne contient que les documents de repli. Il ne doit jamais contenir de réponses privées, de sessions ni de données électorales.
- Une évolution des documents de repli doit incrémenter le nom du cache dans le worker.
- L’installation est exposée par les navigateurs compatibles sur HTTPS ou localhost. Le portail documente les gestes Chrome, Edge et Safari.
- Les routes localisées doivent définir leur point d’entrée clavier sur le contenu principal. Les futurs parcours doivent conserver la vérification serveur de la session et des permissions.
- Le portail n’utilise aucun service IA en production.
