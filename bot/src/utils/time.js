const config = require('../config');

const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: config.timezone,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** "dimanche 13 décembre 2026 02:04", heure de Paris. */
function formatDate(date = new Date()) {
  return dateFormatter.format(date).replace(' à ', ' ');
}

const dayFormatter = new Intl.DateTimeFormat('fr-FR', { timeZone: config.timezone, dateStyle: 'long' });

/** "27 décembre 2026", heure de Paris. */
function formatDay(date = new Date()) {
  return dayFormatter.format(date);
}

/** Temps écoulé lisible : "3 ans", "2 jours", "5 minutes". */
function formatDuration(ms) {
  const units = [
    ['an', 365 * 24 * 3600e3],
    ['mois', 30 * 24 * 3600e3],
    ['jour', 24 * 3600e3],
    ['heure', 3600e3],
    ['minute', 60e3],
  ];
  for (const [name, size] of units) {
    const n = Math.floor(ms / size);
    if (n >= 1) return `${n} ${name}${n > 1 && name !== 'mois' ? 's' : ''}`;
  }
  return "moins d'une minute";
}

/** "10m", "2h", "7j", "1j12h" -> millisecondes (null si invalide). */
function parseDuration(input) {
  const re = /(\d+)\s*(s|m|min|h|j|d)/gi;
  let total = 0;
  let matched = '';
  let m;
  while ((m = re.exec(input)) !== null) {
    const n = Number(m[1]);
    const unit = m[2].toLowerCase();
    if (unit === 's') total += n * 1e3;
    else if (unit === 'm' || unit === 'min') total += n * 60e3;
    else if (unit === 'h') total += n * 3600e3;
    else total += n * 24 * 3600e3;
    matched += m[0];
  }
  if (!total || matched.replace(/\s/g, '') !== input.replace(/\s/g, '')) return null;
  return total;
}

module.exports = { formatDate, formatDay, formatDuration, parseDuration };
