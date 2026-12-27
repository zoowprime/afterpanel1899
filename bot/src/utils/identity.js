// Identité RP d'un membre, lue dans la base du panel (même disque que le bot).
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const config = require('../config');

let statement = null;

/** "Arthur Callahan", ou null si le membre n'a pas de personnage ou si la base n'existe pas encore. */
function rpIdentity(discordId) {
  try {
    statement ??= new DatabaseSync(path.join(config.dataDir, 'afterstory.db'), { readOnly: true, timeout: 1000 }).prepare(
      'SELECT prenom, nom FROM characters WHERE discord_id = ?',
    );
    const row = statement.get(discordId);
    return row ? `${row.prenom} ${row.nom}` : null;
  } catch {
    return null;
  }
}

module.exports = { rpIdentity };
