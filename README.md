# Teriyaki

Compter ses calories sans y passer la soirée. On range une fois les valeurs d'un produit dans le garde-manger, on cuisine en avance en pesant les ingrédients une seule fois, et chaque jour on coche ce qu'on mange.

Appli web pour téléphone, utilisable sur ordinateur. Aucune installation, aucun compte.

## Ce que fait l'appli

- **Jour** : le cercle du jour et les calories restantes, la jauge de protéines, les portions prêtes à cocher en un geste, la répartition par famille d'aliments, le journal par repas, des idées de collation qui rentrent dans ce qu'il reste.
- **Plan** : un questionnaire en sept questions, des recettes de meal prep ajustées aux calories visées par portion, la liste de courses, l'écran de préparation où l'on corrige les grammes réellement pesés.
- **Scanner** : ajouter un aliment avec ses valeurs pour 100 g ou 100 ml.
- **Aliments** : le garde-manger, avec 97 aliments en valeurs moyennes pour démarrer.
- **Médailles** : 13 médailles qui récompensent la régularité et l'équilibre.
- **Réglages** : budget de calories et de protéines, export et import d'une sauvegarde.

## Dans Claude ou hors de Claude

Le même code tourne aux deux endroits, mais pas avec les mêmes possibilités.

| | Dans Claude (artefact) | Hors de Claude (ce dépôt, GitHub Pages) |
|---|---|---|
| Données | Espace privé côté Claude, synchronisé entre appareils | Dans le navigateur de l'appareil, sans synchronisation |
| Lecture d'une étiquette en photo | Oui, par Claude | Non : les valeurs se saisissent à la main |
| Autres idées de recettes par Claude | Oui | Non |
| Export d'une sauvegarde | Fichier | Copie dans le presse-papiers |
| Tout le reste | Oui | Oui |

Hors de Claude, les données vivent uniquement dans le navigateur : vider ses données de navigation les efface. L'export des Réglages sert de sauvegarde.

## Lancer en local

L'appli est faite de fichiers statiques. N'importe quel petit serveur web suffit :

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000.

## Mettre en ligne avec GitHub Pages

Dans le dépôt : Settings, Pages, « Deploy from a branch », branche `main`, dossier `/ (root)`. Le site est servi quelques minutes plus tard à l'adresse `https://<compte>.github.io/<dépôt>/`.

## Organisation du code

JavaScript simple, sans étape de construction ni dépendance.

```
index.html          la page
app.css             tout le style (couleurs, polices et choix des chiffres en tête de fichier)
fonts/              les polices embarquées et leurs licences
js/00-util.js       outils communs, icônes, nombres, dates
js/10-data.js       familles, aliments de base, recettes, collations, médailles
js/20-store.js      enregistrement des données (Claude ou navigateur)
js/30-logic.js      calculs : budget, totaux, propositions, médailles
js/40-ui.js         composants partagés, feuilles, navigation
js/50-jour.js       écran Jour
js/51-aliments.js   garde-manger et scan
js/52-plan.js       plan de la semaine et préparation
js/53-reste.js      médailles, réglages, premier lancement
js/90-main.js       démarrage
```

## Style

Direction « Encre » : papier `#e9ebe5`, encre `#1c1c1a`, filets fins, et une seule couleur, le rouge du sceau `#c23a2b`. Les familles d'aliments se reconnaissent à leur pictogramme, jamais à une couleur.

## Polices

Cormorant Garamond et Instrument Sans, toutes deux sous SIL Open Font License 1.1. Les textes de licence sont dans `fonts/`.

## À savoir

Les valeurs moyennes et les recettes sont des repères : l'étiquette du produit fait foi. L'appli aide à compter, elle ne remplace pas l'avis d'un professionnel de santé.
