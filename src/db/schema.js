// Schéma de la base After Story 1899 (SQLite, un seul fichier sur le disque).
// Appliqué automatiquement au démarrage (CREATE ... IF NOT EXISTS), sans rien effacer.
// Les dates sont du texte ISO (UTC), les booléens des 0 / 1.
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  discord_id    TEXT PRIMARY KEY,
  username      TEXT NOT NULL,
  global_name   TEXT,
  avatar        TEXT,
  is_staff      INTEGER NOT NULL DEFAULT 0,
  is_moderator  INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_login_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS characters (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  discord_id       TEXT NOT NULL UNIQUE REFERENCES users(discord_id) ON DELETE CASCADE,
  prenom           TEXT NOT NULL,
  nom              TEXT NOT NULL,
  sexe             TEXT NOT NULL,
  age              INTEGER NOT NULL,
  date_naissance   TEXT,
  lieu_naissance   TEXT NOT NULL,
  profession       TEXT,
  taille           TEXT,
  yeux             TEXT,
  cheveux          TEXT,
  photo            TEXT,
  cash_cents       INTEGER NOT NULL DEFAULT 0,
  bank_cents       INTEGER NOT NULL DEFAULT 0,
  faim             REAL NOT NULL DEFAULT 100,
  soif             REAL NOT NULL DEFAULT 100,
  stats_updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  en_jeu_since     TEXT,
  last_check_at    TEXT,
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS inventory_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  item_key     TEXT NOT NULL,
  quantity     INTEGER NOT NULL CHECK (quantity > 0),
  equipped     INTEGER NOT NULL DEFAULT 0,
  UNIQUE (character_id, item_key)
);

-- Historique : tout ce qui se passe (joueur ou staff).
CREATE TABLE IF NOT EXISTS history (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER REFERENCES characters(id) ON DELETE CASCADE,
  actor_id     TEXT,
  action       TEXT NOT NULL,
  details      TEXT,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS history_character_idx ON history (character_id, created_at DESC);

-- Ce qu'on montre ou donne à un joueur : il le voit sur son accueil.
CREATE TABLE IF NOT EXISTS notifications (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  discord_id   TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
  kind         TEXT NOT NULL,
  title        TEXT NOT NULL,
  body         TEXT,
  payload      TEXT,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  read_at      TEXT
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (discord_id, read_at);

-- Entreprises créées par le staff (modérateur et plus). Le type vient de src/lib/companies.js.
CREATE TABLE IF NOT EXISTS companies (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type_key    TEXT NOT NULL,
  name        TEXT NOT NULL,
  owner_id    TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
  created_by  TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS companies_type_idx ON companies (type_key);
`;

// Colonnes ajoutées après coup : ajoutées aux bases déjà créées (sans effet si elles existent).
export const MIGRATIONS = [
  'ALTER TABLE users ADD COLUMN is_moderator INTEGER NOT NULL DEFAULT 0',
];
