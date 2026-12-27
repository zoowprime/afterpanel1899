// Bannières western dessinées par le bot (tickets, arrivées, départs, whitelist, patch notes).
// Les illustrations sont les fonds du panel : public/backgrounds/.
const path = require('node:path');
const { createCanvas, GlobalFonts, loadImage } = require('@napi-rs/canvas');

const FONTS_DIR = path.join(__dirname, '..', '..', 'assets', 'fonts');
const BACKGROUNDS_DIR = path.join(__dirname, '..', '..', '..', 'public', 'backgrounds');
GlobalFonts.registerFromPath(path.join(FONTS_DIR, 'Rye.woff2'), 'AS Titre');
GlobalFonts.registerFromPath(path.join(FONTS_DIR, 'Oswald.woff2'), 'AS Etiquette');
GlobalFonts.registerFromPath(path.join(FONTS_DIR, 'EBGaramond.woff2'), 'AS Texte');

const WIDTH = 1200;
const HEIGHT = 450;
const INK = '#0f0a07';
const CREAM = '#f3e6c8';
const SAND = '#cdbb95';

const COLORS = { rouge: '#d04a3a', or: '#d9a441', cendre: '#a08c74' };

// Cadrage de chaque illustration : [position horizontale du sujet, hauteur du cadre], de 0 à 1.
const FOCUS = {
  campement: [0.5, 0.1],
  cavaliers: [0.45, 0.08],
  'champ-en-feu': [0.5, 0.0],
  cloture: [0.3, 0.0],
  corset: [0.55, 0.02],
  escalier: [0.55, 0.15],
  'feu-de-camp': [0.5, 0.1],
  foret: [0.4, 0.0],
  neige: [0.5, 0.3],
  plaines: [0.55, 0.0],
  poncho: [0.5, 0.0],
  rails: [0.5, 0.12],
  saloon: [0.35, 0.15],
  sombrero: [0.5, 0.0],
};

/** Garde les lettres que nos polices savent dessiner (pas d'emoji ni d'alphabets décoratifs). */
function drawable(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .replace(/[^\u0020-\u007E\u00A0-\u00FF\u0152\u0153\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Une ligne si le texte tient dans maxWidth, sinon deux lignes les plus équilibrées possible. */
function wrap(ctx, text, maxWidth) {
  const width = (line) => ctx.measureText(line).width;
  const words = text.split(' ');
  if (words.length === 1 || width(text) <= maxWidth) return [text];
  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  const widest = (lines) => Math.max(...lines.map(width));
  return splits.reduce((best, lines) => (widest(lines) < widest(best) ? lines : best));
}

/** Plus grande taille de titre qui tient en deux lignes. */
function fitTitle(ctx, text, maxWidth) {
  for (let size = 74; ; size -= 2) {
    ctx.font = `${size}px "AS Titre"`;
    const lines = wrap(ctx, text, maxWidth);
    if (size <= 26 || lines.every((l) => ctx.measureText(l).width <= maxWidth)) return { size, lines };
  }
}

async function drawBackground(ctx, name) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Si une image a été renommée ou supprimée, la bannière sort quand même, sur fond uni.
  const image = await loadImage(path.join(BACKGROUNDS_DIR, `${name}.jpg`)).catch(() => null);
  if (image) {
    const [focusX, top] = FOCUS[name] ?? [0.5, 0];
    const w = 900;
    const h = (w * image.height) / image.width;
    const x = Math.max(WIDTH - w, Math.min(940 - focusX * w, WIDTH - w + 190));
    ctx.drawImage(image, x, -top * (h - HEIGHT), w, h);

    // Teinte « vieille affiche » : les violets deviennent rouille et ocre.
    ctx.globalCompositeOperation = 'color';
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#a8542a';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e8c39a';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalCompositeOperation = 'source-over';

    // Encre à gauche, derrière le texte.
    const left = Math.max(x, 0);
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, left, HEIGHT);
    const shade = ctx.createLinearGradient(left, 0, left + 480, 0);
    shade.addColorStop(0, 'rgba(15,10,7,1)');
    shade.addColorStop(0.45, 'rgba(15,10,7,0.82)');
    shade.addColorStop(1, 'rgba(15,10,7,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(left, 0, WIDTH - left, HEIGHT);
  }

  const bottom = ctx.createLinearGradient(0, HEIGHT - 130, 0, HEIGHT);
  bottom.addColorStop(0, 'rgba(15,10,7,0)');
  bottom.addColorStop(1, 'rgba(15,10,7,0.75)');
  ctx.fillStyle = bottom;
  ctx.fillRect(0, HEIGHT - 130, WIDTH, 130);
}

async function fetchImage(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    return res.ok ? await loadImage(Buffer.from(await res.arrayBuffer())) : null;
  } catch {
    return null;
  }
}

async function drawAvatar(ctx, url, color) {
  const image = await fetchImage(url);
  if (!image) return false;
  const [cx, cy, r] = [165, 222, 100];
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(image, cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = SAND;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 12, 0, Math.PI * 2);
  ctx.stroke();
  return true;
}

/**
 * Dessine une bannière 1200 x 450 et renvoie le JPEG.
 * @param {object} o
 * @param {string} o.image      nom d'un fond de public/backgrounds (sans .jpg)
 * @param {string} o.label      petit mot en couleur à côté de « AFTER STORY 1899 »
 * @param {string} o.title      grand titre
 * @param {string} [o.subtitle]
 * @param {string[]} [o.chips]  étiquettes sous le titre
 * @param {string} [o.avatar]   adresse d'un avatar, affiché en médaillon
 * @param {'rouge'|'or'|'cendre'} [o.tone]
 * @returns {Promise<Buffer>}
 */
async function renderBanner({ image, label, title, subtitle, chips = [], avatar, tone = 'rouge' }) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');
  const color = COLORS[tone];

  await drawBackground(ctx, image);
  const avatarShown = Boolean(avatar) && (await drawAvatar(ctx, avatar, color));
  const x = avatarShown ? 310 : 64;
  const maxWidth = avatarShown ? 470 : 600;

  const { size, lines } = fitTitle(ctx, drawable(title), maxWidth);
  const lineHeight = size * 1.12;
  const chipsHeight = chips.length ? 62 : 0;
  const blockHeight = 58 + lines.length * lineHeight + (subtitle ? 46 : 0) + chipsHeight;
  let y = (HEIGHT - 8 - blockHeight) / 2;

  ctx.textBaseline = 'top';
  ctx.font = '26px "AS Etiquette"';
  ctx.letterSpacing = '4px';
  ctx.fillStyle = CREAM;
  ctx.fillText('AFTER STORY 1899', x, y);
  const brandWidth = ctx.measureText('AFTER STORY 1899').width;
  ctx.fillStyle = color;
  ctx.fillText(drawable(label).toUpperCase(), x + brandWidth + 16, y);
  ctx.letterSpacing = '0px';
  y += 58;

  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 3;
  ctx.font = `${size}px "AS Titre"`;
  ctx.fillStyle = CREAM;
  for (const line of lines) {
    ctx.fillText(line, x, y + size * 0.86);
    y += lineHeight;
  }

  if (subtitle) {
    ctx.font = '31px "AS Texte"';
    ctx.fillStyle = SAND;
    ctx.fillText(drawable(subtitle), x, y + 36);
    y += 46;
  }
  ctx.shadowColor = 'transparent';

  if (chips.length) {
    ctx.font = '21px "AS Etiquette"';
    let chipX = x;
    for (const chip of chips.map(drawable)) {
      const w = ctx.measureText(chip).width + 48;
      ctx.beginPath();
      ctx.roundRect(chipX, y + 22, w, 38, 6);
      ctx.fillStyle = 'rgba(15,10,7,0.7)';
      ctx.fill();
      ctx.strokeStyle = SAND;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillRect(chipX + 14, y + 37, 9, 9);
      ctx.fillStyle = CREAM;
      ctx.fillText(chip, chipX + 33, y + 49);
      chipX += w + 12;
    }
  }

  // Liseré du bas.
  const rule = ctx.createLinearGradient(0, 0, WIDTH, 0);
  rule.addColorStop(0, '#7a1313');
  rule.addColorStop(0.6, color);
  rule.addColorStop(1, '#e8c37a');
  ctx.fillStyle = rule;
  ctx.fillRect(0, HEIGHT - 8, WIDTH, 8);

  return canvas.encode('jpeg', 90);
}

module.exports = { renderBanner, drawable };
