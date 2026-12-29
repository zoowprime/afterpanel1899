// Petits bruits fabriqués par le navigateur (aucun fichier son). Muets si le joueur coupe le son.
const CLE = 'gestes-son';
let ctx = null; let blanc = null; let sortie = null;

export const sonActif = () => { try { return localStorage.getItem(CLE) !== 'non'; } catch { return true; } };
export function reglerSon(oui) {
  try { localStorage.setItem(CLE, oui ? 'oui' : 'non'); } catch { /* navigation privée */ }
  if (sortie) sortie.gain.value = oui ? 0.55 : 0;
}
/** À appeler dans un clic : les navigateurs refusent le son avant. */
export function reveiller() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    if (blanc) return;
    blanc = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = blanc.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    sortie = ctx.createGain(); sortie.gain.value = sonActif() ? 0.55 : 0; sortie.connect(ctx.destination);
  } catch { ctx = null; }
}
export function dormir() { ctx?.suspend?.(); }

function souffle(freq, q, duree, volume, { type = 'bandpass', fin = freq, attaque = 0.004 } = {}) {
  if (!ctx || !blanc) return;
  const t = ctx.currentTime; const s = ctx.createBufferSource(); const f = ctx.createBiquadFilter(); const g = ctx.createGain();
  s.buffer = blanc; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(fin, t + duree);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + attaque); g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  s.connect(f).connect(g).connect(sortie); s.start(t, Math.random()); s.stop(t + duree + 0.02);
}
function tinte(freq, duree, volume) {
  if (!ctx || !sortie) return;
  const t = ctx.currentTime;
  for (const [k, v] of [[1, 1], [2.76, 0.5], [5.4, 0.25]]) {
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = freq * k; g.gain.setValueAtTime(volume * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + duree / k);
    o.connect(g).connect(sortie); o.start(t); o.stop(t + duree);
  }
}
const vibre = (ms) => { if (sonActif()) navigator.vibrate?.(ms); };

export const sons = {
  coup: (force) => { tinte(1450 + Math.random() * 250, 0.35, 0.10 + force * 0.14); souffle(420, 0.8, 0.22, 0.9, { type: 'lowpass', fin: 90 }); vibre(20 + force * 30); },
  eboulis: () => { for (let i = 0; i < 5; i += 1) setTimeout(() => souffle(700 + Math.random() * 900, 2, 0.08, 0.28), 120 + i * 70 * Math.random()); },
  tamis: (force) => souffle(2600, 0.7, 0.14, 0.16 * force, { attaque: 0.03 }),
  caillou: () => { souffle(1500, 4, 0.07, 0.5); vibre(12); },
  rate: () => { souffle(260, 2, 0.16, 0.6); vibre([20, 40, 20]); },
  air: () => souffle(500, 0.6, 0.45, 0.5, { fin: 1300, attaque: 0.08 }),
  verse: () => souffle(900, 0.5, 0.2, 0.12, { attaque: 0.06 }),
  gresille: () => { souffle(4200, 0.6, 0.7, 0.3, { fin: 1600 }); vibre(15); },
  bien: () => tinte(880, 0.5, 0.06),
};
