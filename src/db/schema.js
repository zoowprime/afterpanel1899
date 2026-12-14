// Schéma du panel After Story 1899.
// Appliqué automatiquement au démarrage (CREATE ... IF NOT EXISTS), sans rien effacer.
export const SCHEMA = `

CREATE TABLE IF NOT EXISTS users (
  discord_id    TEXT PRIMARY KEY,
  username      TEXT NOT NULL,
  global_name   TEXT,
  avatar        TEXT,
  is_staff      BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS characters (
  id               SERIAL PRIMARY KEY,
  discord_id       TEXT NOT NULL UNIQUE REFERENCES users(discord_id) ON DELETE CASCADE,
  prenom           TEXT NOT NULL,
  nom              TEXT NOT NULL,
  sexe             TEXT NOT NULL,
  age              INTEGER NOT NULL,
  nationalite      TEXT NOT NULL,
  lieu_naissance   TEXT NOT NULL,
  cash_cents       INTEGER NOT NULL DEFAULT 0,
  bank_cents       INTEGER NOT NULL DEFAULT 0,
  faim             REAL NOT NULL DEFAULT 100,
  soif             REAL NOT NULL DEFAULT 100,
  stats_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  en_jeu_since     TIMESTAMPTZ,
  last_check_at    TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventory_items (
  id           SERIAL PRIMARY KEY,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  item_key     TEXT NOT NULL,
  quantity     INTEGER NOT NULL CHECK (quantity > 0),
  equipped     BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (character_id, item_key)
);

-- Historique : tout ce qui se passe (joueur ou staff).
CREATE TABLE IF NOT EXISTS history (
  id           SERIAL PRIMARY KEY,
  character_id INTEGER REFERENCES characters(id) ON DELETE CASCADE,
  actor_id     TEXT,
  action       TEXT NOT NULL,
  details      TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS history_character_idx ON history (character_id, created_at DESC);

-- Ce qu'on montre ou donne à un joueur : il le voit sur son accueil.
CREATE TABLE IF NOT EXISTS notifications (
  id           SERIAL PRIMARY KEY,
  discord_id   TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
  kind         TEXT NOT NULL,
  title        TEXT NOT NULL,
  body         TEXT,
  payload      JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at      TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (discord_id, read_at);

-- v2 : certificat d'identité complet + photo du personnage.
ALTER TABLE characters ALTER COLUMN nationalite DROP NOT NULL;
ALTER TABLE characters ADD COLUMN IF NOT EXISTS date_naissance DATE;
ALTER TABLE characters ADD COLUMN IF NOT EXISTS profession TEXT;
ALTER TABLE characters ADD COLUMN IF NOT EXISTS taille TEXT;
ALTER TABLE characters ADD COLUMN IF NOT EXISTS yeux TEXT;
ALTER TABLE characters ADD COLUMN IF NOT EXISTS cheveux TEXT;
-- Photo en JPEG (data URL), réduite dans le navigateur avant l'envoi.
ALTER TABLE characters ADD COLUMN IF NOT EXISTS photo TEXT;
`;
