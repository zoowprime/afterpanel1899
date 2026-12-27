# Patch notes

Un fichier par changement visible du panel ou du bot. À chaque mise en ligne, le bot publie
dans le salon patch note les fichiers qu'il n'a pas encore envoyés, du plus ancien au plus récent.

Nom du fichier : `AAAA-MM-JJ-sujet.json` (minuscules, sans accent). Ne renomme pas une note déjà
publiée, elle repartirait. Modifier une note déjà publiée ne change pas le message sur Discord.

```json
{
  "emoji": "🏦",
  "titre": "La banque ouvre ses portes",
  "accroche": "Une phrase d'ambiance, 200 caractères maximum.",
  "image": "saloon",
  "nouveautes": [{ "nom": "Comptes", "texte": "dépose et retire ton argent au guichet." }],
  "ameliorations": [],
  "corrections": []
}
```

- `titre` : 60 caractères maximum. `image` : un fond de `public/backgrounds/`, sans `.jpg`.
- Au moins une ligne dans l'une des trois listes ; une liste vide peut être retirée.
- Écris pour les joueurs : ce qui change pour eux, sans mots techniques.

Vérifier avant d'envoyer : `npm run patchnotes`.
