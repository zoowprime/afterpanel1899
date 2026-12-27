// Montants : « 12,50 » <-> centimes, et montants écrits en toutes lettres (chèques).
// Sans accès à la base : utilisable aussi dans les composants du navigateur.

export const money = (cents) =>
  `${(cents / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;

/** "1 250,50" -> 125050 ; NaN si ce n'est pas un montant. */
export function toCents(v) {
  const s = String(v ?? '').replace(/[\s\u00a0\u202f$]/g, '').replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : NaN;
}

const UNITS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
const TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];

function below100(n) {
  if (n < 20) return UNITS[n];
  const t = Math.floor(n / 10);
  const rest = n - (t === 7 || t === 9 ? t - 1 : t) * 10;
  if (rest === 0) return TENS[t] + (t === 8 ? 's' : '');
  return `${TENS[t]}${(rest === 1 || rest === 11) && t < 8 ? ' et ' : '-'}${UNITS[rest]}`;
}
function below1000(n, last = true) {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  const words = rest ? below100(rest) : '';
  const out = !h ? words : `${h > 1 ? `${UNITS[h]} ` : ''}cent${h > 1 && !rest ? 's' : ''}${rest ? ` ${words}` : ''}`;
  return last ? out : out.replace(/(cent|vingt)s$/, '$1'); // « deux cent mille », « quatre-vingt mille »
}
function toWords(n) {
  if (n === 0) return UNITS[0];
  const m = Math.floor(n / 1e6);
  const k = Math.floor((n % 1e6) / 1000);
  const rest = n % 1000;
  return [
    m ? `${below1000(m)} million${m > 1 ? 's' : ''}` : '',
    k ? (k === 1 ? 'mille' : `${below1000(k, false)} mille`) : '',
    rest ? below1000(rest) : '',
  ].filter(Boolean).join(' ');
}

/** 1250 -> "douze dollars et cinquante cents" */
export function moneyWords(cents) {
  const d = Math.floor(cents / 100);
  const c = cents % 100;
  const dollars = `${toWords(d)}${d >= 1e6 && d % 1e6 === 0 ? ' de' : ''} dollar${d > 1 ? 's' : ''}`;
  const parts = [d || !c ? dollars : '', c ? `${toWords(c)} cent${c > 1 ? 's' : ''}` : ''];
  return parts.filter(Boolean).join(' et ');
}
