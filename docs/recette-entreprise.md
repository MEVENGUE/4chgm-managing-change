# Recette entreprise de 4CHGM

## Portefeuille fictif Nord & Sud

Le scénario vérifie la chaîne de décision du responsable du changement, du contrôle de gestion et de la direction. Les cinq initiatives sont des exemples inventés. Les montants sont en dollars américains.

| Initiative | Prévu | Dépensé | Cas vérifié |
| --- | ---: | ---: | --- |
| ERP Nord | 120 000,00 | 60 000,00 | Aucun utilisateur actif sur 80, objectif de 75 % |
| CRM Sud | 10 000,00 | 10 000,01 | Dépassement d’un centime, dépendance à ERP Nord, action en retard, usage inconnu |
| Archives | 120 000,00 | 60 000,00 | Initiative livrée, 60 actifs sur 80, dernière observation vieille de 40 jours |
| Migration réseau | 120 000,00 | 125 000,00 | Risque de 92/100, échéance dépassée, dépassement de 5 000 |
| Formation agence | 20 000,00 | 3 500,00 | Création au formulaire puis relecture par l’API |
| **Total** | **390 000,00** | **258 500,01** | **Deux dépassements totalisant 5 000,01** |

Le coût final estimé s’élève à 470 000,02 USD dans ce scénario. La projection additionne les estimations de chaque initiative, arrondies au centime. Pour les deux initiatives à mi-parcours dont les dépenses dépassent déjà le budget, l’extrapolation double les dépenses. Pour Archives, l’application retient les dépenses finales. Pour Formation agence, sans avancement déclaré, elle retient le budget. La projection est indicative.

## Critères d’acceptation

- **Direction**. Le rapport affiche les trois plans ayant des groupes. Le taux de 0 % d’ERP Nord, la mention « Non mesuré » de CRM Sud et le taux historique de 75 % d’Archives restent distincts. Un repère signale les dernières mesures de plus de 28 jours sans les retirer. L’agrégation des groupes utilise les effectifs observés. Deux groupes peuvent recouvrir une partie des mêmes personnes.
- **Plan d’action**. Le responsable ouvre CRM Sud depuis la notification de retard. La bonne initiative et l’onglet restent affichés après rechargement. Une fois la clôture enregistrée par le serveur, l’alerte disparaît. Les notes de terrain et les titres d’actions ne figurent pas dans la synthèse de direction.
- **Finance**. Les compteurs et les montants de la page Projets suivent la sélection exportée en CSV. Le filtre des dépassements renvoie deux lignes. Une recherche de CRM seule restitue 10 000,01 USD de dépenses et une ligne de données. Le tableau de bord conserve sa portée globale. Un budget nul ne permet pas de calculer un pourcentage d’écart.
- **Copilote**. Les quatre raccourcis du portefeuille calculent localement le budget, les risques, les échéances et le calendrier. Ils affichent au maximum dix lignes et indiquent si d’autres résultats existent. En mode connecté, ces réponses temporaires disparaissent au rechargement. Les questions libres et les pièces jointes suivent le flux de consentement du serveur. En l’absence de fournisseur configuré, le service indique qu’aucune analyse IA n’a eu lieu.
- **Équipe**. Un lecteur peut consulter le projet. Un éditeur peut le modifier. Un membre suspendu perd son accès. Deux modifications concurrentes sur une même version donnent une sauvegarde et un conflit. Une sauvegarde sans modification ne génère ni événement de mise à jour ni nouvelle version.
- **Documents**. L’import conserve le texte des diapositives et des tableaux Word pris en charge. Le compteur d’indexation retient les documents indexés. Les résultats restent dans l’espace de travail concerné. Le PDF de la liste conserve les intitulés saisis et adapte les statuts à la langue choisie.

## Reproduire les essais

Suivre la [procédure de recette locale](exploitation.md#recette-reproductible) avec une base jetable, une API en environnement de test et les fournisseurs externes déconnectés. Les scénarios créent des comptes, des documents et des initiatives. L’interface de test doit avoir été compilée avec la même URL d’API locale que celle utilisée au démarrage.

```sh
node scripts/check-api-config.cjs
node scripts/check-i18n.cjs
node scripts/check-change.cjs
node scripts/check-initiatives.cjs
node scripts/check-enterprise.cjs
node scripts/check-copilot.cjs
(cd backend && ENVIRONMENT=test DATABASE_URL=sqlite:// python -m unittest discover -s tests -v)
```

Avec PostgreSQL temporaire, FastAPI au port 8137 et Next.js au port 3137, exécuter les contrôles suivants. Le test d’interface requiert Playwright disponible dans l’environnement de test et Chromium. La variable facultative `CHROME_BIN` désigne un exécutable Chrome installé. La variable facultative `QA_OUTPUT` désigne un dossier existant destiné aux captures et au PDF fictif.

```sh
export NEXT_PUBLIC_API_URL=http://127.0.0.1:8137
CHECK_PG_CONCURRENCY=1 node scripts/check-gateway.mjs
node scripts/check-enterprise-ui.cjs
```

## Rapport PDF de pilotage

Depuis le tableau de bord connecté, ouvrir **Rapport de pilotage** puis **Rapport PDF**. Le serveur lit les initiatives de l’espace courant au moment du téléchargement. L’aperçu à l’écran et sa version imprimable restent disponibles en démonstration. Un changement enregistré par un collègue après l’ouverture de la fenêtre peut apparaître dans le PDF avant d’apparaître dans l’aperçu.

Le scénario Nord & Sud produit six pages avec signets et graphiques vectoriels. Dans un autre portefeuille, l’application adapte le nombre de pages aux données disponibles.

1. Une vue d’ensemble relie la répartition des statuts, l’avancement moyen et les retards à une première décision à préparer.
2. Le budget, les dépenses et la projection partagent une même échelle. Les dépassements constatés de 5 000,01 USD cumulent les excès sur les initiatives concernées. L’écart net prévu de 80 000,02 USD tient compte des économies prévues sur les autres initiatives. La projection suppose un rythme de dépense constant et explique les exceptions.
3. La matrice croise le risque et l’impact des initiatives ouvertes. Un risque élevé commence à 70 sur 100. Le statut « À risque » est déclaré séparément. Le compteur des prérequis indique combien d’initiatives ont au moins une dépendance non terminée.
4. Les taux d’usage utilisent les actifs et les effectifs du dernier relevé de chaque groupe mesuré. Les groupes sans mesure sont exclus du calcul. Les actions ouvertes restent suivies après la livraison.
5. Pour chaque groupe disposant d’une enquête complète, le rapport donne les réponses sur l’information, la compréhension, l’adhésion et la participation. La participation de Logistique est de 19 sur 45 répondants, soit 42 %. L’usage réel est de 0 sur 80, soit 0 %. Le Copilote propose une action sur la dimension la plus faible ou une nouvelle enquête si les données ont plus de 28 jours.
6. Le registre inclut toutes les initiatives, leurs responsables, les échéances et les montants au centime. La pagination est automatique. Un portefeuille vide donne une seule page sans taux inventé.

Le Copilote produit les explications et recommandations à partir des chiffres du rapport, sans appel externe par défaut. Les lecteurs peuvent télécharger cette version. Les propriétaires et éditeurs peuvent en plus donner leur accord dans **Copilote IA**, puis cocher **Ajouter un commentaire IA au PDF** pour ce téléchargement. Seuls quatorze indicateurs agrégés du portefeuille sont envoyés à OpenAI. Aucun nom, texte d’action, commentaire de terrain ou détail des enquêtes ne figure dans cette requête. La suggestion du modèle est identifiée séparément. Si elle est indisponible ou rejetée, les graphiques et la lecture locale restent disponibles.

Les tests de rendu dans `backend/tests/test_portfolio_pdf.py` contrôlent les signets, les limites de page, les six langues, les observations absentes et la pagination de 120 initiatives. Les tests de l’API emploient un fournisseur IA simulé.

## Périmètre restant à valider

Ces contrôles portent sur une instance isolée. Les tests de droits, d’import et de calcul ne mesurent pas la capacité à servir simultanément des centaines de personnes. Le jeu de 1 500 projets teste le calcul des dépendances en mémoire. Les fournisseurs d’identité, le courriel, le stockage externe, les traitements asynchrones et les réponses réelles du modèle doivent être qualifiés avec leurs configurations de préproduction.
