/**
 * Image Wall — Générateur de collage photo aléatoire
 *
 * Usage:
 *   node collage.js [dossier_images] [sortie.png]
 *
 * Exemples:
 *   node collage.js                        (dossier du script, nom auto)
 *   node collage.js ./photos               (nom de sortie auto)
 *   node collage.js ./photos mon-collage.png
 */

const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

// ─── Chargement de la configuration ──────────────────────────────────────────
const configPath = path.join(path.dirname(path.resolve(process.argv[1])), "config.json");
if (!fs.existsSync(configPath)) {
  console.error("❌ Fichier config.json introuvable à côté de collage.js");
  process.exit(1);
}
const raw = JSON.parse(fs.readFileSync(configPath, "utf8"));

const CONFIG = {
  canvasWidth:       raw.canvas.largeur,
  canvasHeight:      raw.canvas.hauteur,
  thumbLongSide:     raw.vignettes.coteLong,
  maxRotation:       raw.rotation.maxDegres,
  placementAttempts: raw.chevauchement.tentatives,
  maxOverlapFraction:raw.chevauchement.fractionMax,
  background:        { r: raw.fond.r, g: raw.fond.g, b: raw.fond.b },
  extensions:        raw.extensions.liste,
};
// ─────────────────────────────────────────────────────────────────────────────

function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function collectImages(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const images = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (CONFIG.extensions.includes(ext)) {
      images.push(path.join(dir, entry.name));
    }
  }

  return images;
}

async function processImage(filePath) {
  const rotation = randomBetween(
    -CONFIG.maxRotation,
    CONFIG.maxRotation
  );

  // Lire les dimensions originales pour détecter l'orientation
  const orig = await sharp(filePath).metadata();
  const origW = orig.width || 1;
  const origH = orig.height || 1;

  // Respecter l'orientation : portrait, paysage ou carré
  let resizeW, resizeH;
  if (origW >= origH) {
    // Paysage ou carré → le côté long est la largeur
    resizeW = CONFIG.thumbLongSide;
    resizeH = Math.round(CONFIG.thumbLongSide * (origH / origW));
  } else {
    // Portrait → le côté long est la hauteur
    resizeH = CONFIG.thumbLongSide;
    resizeW = Math.round(CONFIG.thumbLongSide * (origW / origH));
  }

  // Redimensionner l'image en conservant le ratio
  let pipeline = sharp(filePath).resize(resizeW, resizeH, {
    fit: "fill",
  });

  // Appliquer la rotation avec fond transparent
  if (rotation !== 0) {
    pipeline = pipeline.rotate(rotation, {
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    });
  }

  const buffer = await pipeline.png().toBuffer();

  // Récupérer les dimensions réelles après rotation (le cadre s'agrandit)
  const meta = await sharp(buffer).metadata();

  return { buffer, width: meta.width, height: meta.height };
}

async function generateCollage(inputDir, outputPath) {
  console.log(`📂 Lecture des images depuis : ${inputDir}`);
  const imagePaths = collectImages(inputDir);

  if (imagePaths.length === 0) {
    console.error("❌ Aucune image trouvée dans le dossier spécifié.");
    process.exit(1);
  }

  console.log(`🖼  ${imagePaths.length} image(s) trouvée(s).`);
  console.log(
    `🎨 Canvas : ${CONFIG.canvasWidth}×${CONFIG.canvasHeight} px`
  );

  const composites = [];
  const placedBoxes = []; // boîtes AABB des images déjà posées [{x,y,w,h}]
  let processed = 0;

  // Calcule l'aire de chevauchement entre deux rectangles AABB
  function overlapArea(ax, ay, aw, ah, bx, by, bw, bh) {
    const ix = Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax, bx));
    const iy = Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay, by));
    return ix * iy;
  }

  // Calcule le chevauchement total d'une position candidate avec les images déjà placées
  function totalOverlap(x, y, w, h) {
    let total = 0;
    for (const b of placedBoxes) {
      total += overlapArea(x, y, w, h, b.x, b.y, b.w, b.h);
    }
    return total;
  }

  for (const filePath of imagePaths) {
    try {
      const { buffer, width, height } = await processImage(filePath);

      // Débordement autorisé sur les bords (10%)
      const margin = 0.10;
      const xMin = -Math.floor(width * margin);
      const xMax = CONFIG.canvasWidth - width + Math.floor(width * margin);
      const yMin = -Math.floor(height * margin);
      const yMax = CONFIG.canvasHeight - height + Math.floor(height * margin);

      // Tester plusieurs positions et garder celle avec le moins de chevauchement
      const maxAllowed = width * height * CONFIG.maxOverlapFraction;
      let bestX = randomBetween(xMin, xMax);
      let bestY = randomBetween(yMin, yMax);
      let bestOverlap = totalOverlap(bestX, bestY, width, height);

      for (let attempt = 1; attempt < CONFIG.placementAttempts; attempt++) {
        const cx = randomBetween(xMin, xMax);
        const cy = randomBetween(yMin, yMax);
        const ov = totalOverlap(cx, cy, width, height);
        if (ov < bestOverlap) {
          bestX = cx;
          bestY = cy;
          bestOverlap = ov;
          if (bestOverlap <= maxAllowed) break; // assez bon, on arrête tôt
        }
      }

      const x = bestX;
      const y = bestY;

      placedBoxes.push({ x, y, w: width, h: height });
      composites.push({ input: buffer, left: x, top: y });
      processed++;

      if (processed % 10 === 0) {
        process.stdout.write(`\r   ↳ ${processed}/${imagePaths.length} traitées...`);
      }
    } catch (err) {
      console.warn(`\n⚠️  Ignoré (${path.basename(filePath)}) : ${err.message}`);
    }
  }

  console.log(`\r   ↳ ${processed}/${imagePaths.length} traitées.   `);

  if (composites.length === 0) {
    console.error("❌ Aucune image n'a pu être traitée.");
    process.exit(1);
  }

  console.log("⚙️  Composition du collage en cours...");

  await sharp({
    create: {
      width: CONFIG.canvasWidth,
      height: CONFIG.canvasHeight,
      channels: 3,
      background: CONFIG.background,
    },
  })
    .composite(composites)
    .png({ compressionLevel: 9 })
    .toFile(outputPath);

  const stat = fs.statSync(outputPath);
  const sizeMb = (stat.size / 1024 / 1024).toFixed(1);

  console.log(`✅ Collage enregistré : ${outputPath} (${sizeMb} Mo)`);
}

// ─── Entrée principale ────────────────────────────────────────────────────────
const [, , inputArg, outputArg] = process.argv;

// Dossier du script lui-même
const scriptDir = path.dirname(path.resolve(process.argv[1]));

// Dossier d'images : argument ou sous-dossier "Image" par défaut
const inputDir = inputArg ? path.resolve(inputArg) : path.join(scriptDir, "Image");

// Nom de fichier de sortie horodaté : output[aaaa-mm-jj-hh-mm-ss].png
function buildOutputName() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join("-");
  return `output[${stamp}].png`;
}

const outputPath = outputArg
  ? path.resolve(outputArg)
  : path.join(scriptDir, buildOutputName());

if (!fs.existsSync(inputDir)) {
  fs.mkdirSync(inputDir, { recursive: true });
  console.log(`📁 Dossier créé : ${inputDir}`);
  console.log("   ↳ Ajoute des images dedans puis relance le script.");
  process.exit(0);
}

generateCollage(inputDir, outputPath).catch((err) => {
  console.error("❌ Erreur fatale :", err.message);
  process.exit(1);
});
