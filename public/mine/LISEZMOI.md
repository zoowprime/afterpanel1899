# Décors et outils de la mine

Images et modèles originaux, calculés avec Blender. Les scripts sont dans les fichiers du projet, `panel/mine-3d/`.

- `carreau.webp` : le décor où l'on choisit son poste.
- `<lieu>-l.webp`, `<lieu>-p.webp` : décor d'un geste, en paysage et en portrait. `-env.webp` : panorama du lieu, qui éclaire
  les outils. `-feu-…` : la part de lumière du feu, ajoutée à l'écran selon la chaleur.
  Ces images sont enregistrées en lumière linéaire : elles paraissent trop claires hors du panel, c'est normal.
- `<geste>.glb` : outils, mains et matière animés.

La caméra de chaque lieu est écrite deux fois, dans le script Blender et dans `src/components/gestes/<geste>.js` : si l'une
change, l'autre aussi.
