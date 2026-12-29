# Conduire le changement dans 4CHGM

Ouvrez **Transformation** à l’adresse `/dashboard/transformation` et choisissez une initiative. Si le portefeuille est vide, créez d’abord une initiative dans **Projets**. En mode connecté, le propriétaire et les éditeurs peuvent modifier le plan. Les lecteurs peuvent le consulter.

En démonstration, utilisez des données fictives. Les modifications restent dans le navigateur et ne sont pas transférées à un compte connecté.

## Préparer le suivi

Dans **Adoption**, précisez le **sponsor** qui soutient le projet et la **raison du changement**. Ajoutez un groupe par équipe concernée, avec son effectif, son objectif d’adoption de 1 à 100 %, son niveau d’impact et sa position actuelle (relais, neutre ou en opposition).

Le **signal DRAS** qualifie une observation collective. Choisissez *Discours*, *Routines*, *Actions*, *Symboles* ou *Aucun signal*. Par exemple, si l’équipe continue de remplir l’ancien registre chaque matin, sélectionnez *Routines* et décrivez cette pratique sans citer de personnes.

## Mesurer l’adoption

Sélectionnez **Ajouter une mesure**. Saisissez les nombres observés pour le groupe, à raison d’une mesure par jour. La date ne peut pas dépasser le jour courant en UTC. L’effectif enregistré à cette date reste associé à la mesure si la taille du groupe change ensuite.

| Indicateur | Valeurs à saisir | Calcul |
|---|---|---|
| ICAP | Nombre de répondants et réponses positives pour chacune des dimensions *Information*, *Compréhension*, *Adhésion* et *Participation* | Réponses positives de la dimension divisées par le nombre de répondants |
| Adoption sur 28 jours | Nombre d’utilisateurs distincts actifs dans le groupe pendant les 28 jours se terminant à la date de mesure | Utilisateurs actifs divisés par l’effectif du groupe à cette date |

Il faut au moins un répondant. Pour chaque dimension, le nombre de réponses positives ne peut pas dépasser le nombre de répondants. Une personne peut répondre positivement à plusieurs questions. Les actifs peuvent être plus nombreux que les répondants, dans la limite de l’effectif.

Pour essayer le calcul, saisissez ces deux mesures à la même date.

| Groupe | Effectif | Répondants | Information | Compréhension | Adhésion | Participation | Actifs |
|---|---|---|---|---|---|---|---|
| Accueil | 20 | 10 | 9 | 8 | 7 | 5 | 20 |
| Logistique | 80 | 40 | 36 | 28 | 25 | 18 | 30 |

L’adoption de l’initiative atteint **50 %**, soit 50 actifs sur 100 personnes. À l’accueil, 8 des 10 répondants comprennent le changement, ce qui donne **80 %** pour la compréhension.

Le calcul retient la mesure la plus récente de chaque groupe. Laissez les actifs vides si le nombre est inconnu. Le groupe est alors exclu du calcul global, même si une mesure antérieure indiquait des actifs. Saisissez **0** si vous avez vérifié qu’il n’y en a aucun. Évitez les groupes qui se recoupent, car les effectifs sont additionnés sans dédoublonnage entre groupes.

## Organiser la suite

- **Plan d’action** — Ajoutez une action de communication, de formation ou d’accompagnement. Précisez le groupe, le titre, le responsable et l’échéance. Cochez **Terminée** quand elle est réalisée. Avant de supprimer un groupe, réaffectez ou retirez ses actions et ses mesures.
- **Décision** — Consignez la décision déjà prise (*Feu vert*, *Sous conditions* ou *Report*), son autorité, sa date, son motif et le plan de retour arrière. La fiche conserve la décision courante. Elle ne donne aucune autorisation de déploiement.
- **Charge des équipes** — Repérez les périodes où plusieurs initiatives sollicitent le même groupe. Les dates de début et de fin sont incluses. Une seule journée commune suffit. Les initiatives terminées, en pause ou sans calendrier valide sont exclues. Les noms doivent correspondre exactement après retrait des espaces aux extrémités, normalisation Unicode et passage en minuscules. Vérifiez avec l’équipe si les sollicitations dépassent réellement sa capacité.
- **Portefeuille** — Consultez les indicateurs de livraison des initiatives pour rapprocher avancement du projet et adoption observée.

Les chiffres sont saisis manuellement. L’enregistrement du plan ne déclenche aucun import de fichier ni envoi de son contenu au copilote. Pour préparer une revue, téléchargez le rapport ou imprimez-le. Vérifiez les données qu’il contient avant de le partager.
