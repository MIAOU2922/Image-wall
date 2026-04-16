# Image Wall — Générateur de collage photo

Génère automatiquement un grand collage à partir d'un dossier de photos.  
Les images sont placées de façon aléatoire sur un fond sombre, en respectant leur orientation (portrait, paysage, carré), avec peu de chevauchement.

---

## Prérequis

- [Node.js](https://nodejs.org/) version 18 ou plus récente

---

## Installation

1. Télécharge ou clone ce dossier
2. Ouvre un terminal dans le dossier `Image wall`
3. Lance la commande :

```
npm install
```

---

## Utilisation

### Lancement simple (recommandé)

Place tes photos dans le sous-dossier `Image` puis lance :

```
node collage.js
```

Le collage sera enregistré automatiquement dans le même dossier, avec un nom horodaté :  
`output[2026-04-16-14-32-07].png`

### Avec un dossier personnalisé

```
node collage.js ./mon-dossier-photos
```

### Avec un nom de sortie personnalisé

```
node collage.js ./mon-dossier-photos mon-collage.png
```

---

## Structure des fichiers

```
Image wall/
├── Image/           ← Mets tes photos ici (créé automatiquement au premier lancement)
├── collage.js       ← Script principal (ne pas modifier)
├── config.json      ← Paramètres du collage (à modifier selon tes besoins)
├── package.json     ← Dépendances Node.js
└── README.md        ← Ce fichier
```

---

## Configuration

Ouvre le fichier **`config.json`** pour ajuster le rendu, sans toucher au code.

| Paramètre | Description | Valeur par défaut |
|---|---|---|
| `canvas.largeur` | Largeur de l'image de sortie en pixels | `7680` (8K) |
| `canvas.hauteur` | Hauteur de l'image de sortie en pixels | `4320` (8K) |
| `vignettes.coteLong` | Taille du plus grand côté de chaque photo (px) | `400` |
| `rotation.maxDegres` | Angle de rotation max en degrés (`0` = droit) | `0` |
| `chevauchement.tentatives` | Nombre d'essais de placement par image (plus = moins de chevauchement, mais plus lent) | `100` |
| `chevauchement.fractionMax` | Part max d'une photo pouvant être cachée (`0` = jamais, `1` = toujours autorisé) | `0.05` |
| `fond.r/g/b` | Couleur de fond (Rouge, Vert, Bleu entre 0 et 255) | `20, 20, 20` (quasi-noir) |
| `extensions.liste` | Formats d'images acceptés | jpg, png, webp, … |

### Exemples de réglages

**Poster très dense, petites vignettes :**
```json
"vignettes": { "coteLong": 250 },
"chevauchement": { "tentatives": 20, "fractionMax": 0.25 }
```

**Collage aéré, grandes photos, fond blanc :**
```json
"vignettes": { "coteLong": 700 },
"chevauchement": { "tentatives": 150, "fractionMax": 0.01 },
"fond": { "r": 255, "g": 255, "b": 255 }
```

**Avec légère rotation :**
```json
"rotation": { "maxDegres": 8 }
```

---

## Formats d'images supportés

JPG · JPEG · PNG · WebP · TIFF · GIF · AVIF

---

## Notes

- Plus le dossier contient de photos, plus le collage sera rempli.
- Si le dossier `Image` n'existe pas, il est créé automatiquement au premier lancement.
- L'image de sortie est au format **PNG** pour éviter toute perte de qualité.
- En 8K avec beaucoup d'images, la génération peut prendre quelques minutes.
