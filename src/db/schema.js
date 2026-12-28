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
  coma_until       TEXT,
  coma_reason      TEXT,
  coma_by          TEXT,
  telegram_number  TEXT,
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
  city        TEXT,
  description TEXT,
  is_open     INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS companies_type_idx ON companies (type_key);

-- Grades d'une entreprise, définis par le patron (rank : 1 = le plus bas).
CREATE TABLE IF NOT EXISTS company_grades (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id  INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  rank        INTEGER NOT NULL
);

-- Employés (le patron n'y est pas : c'est companies.owner_id). Un joueur = une seule entreprise.
CREATE TABLE IF NOT EXISTS company_members (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id  INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  discord_id  TEXT NOT NULL UNIQUE REFERENCES users(discord_id) ON DELETE CASCADE,
  grade_id    INTEGER REFERENCES company_grades(id) ON DELETE SET NULL,
  is_co       INTEGER NOT NULL DEFAULT 0,
  joined_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Stockage de l'entreprise (150 kg).
CREATE TABLE IF NOT EXISTS company_storage (
  company_id  INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  item_key    TEXT NOT NULL,
  quantity    INTEGER NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (company_id, item_key)
);

-- Candidatures envoyées depuis Métiers.
CREATE TABLE IF NOT EXISTS applications (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id  INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  discord_id  TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
  message     TEXT,
  status      TEXT NOT NULL DEFAULT 'pending',
  decided_by  TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  decided_at  TEXT
);

-- Télégrammes : la boîte postale de chaque joueur.
CREATE TABLE IF NOT EXISTS telegrams (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  to_id       TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
  from_id     TEXT,
  from_label  TEXT NOT NULL,
  from_number TEXT,
  to_label    TEXT,
  to_number   TEXT,
  to_deleted  INTEGER NOT NULL DEFAULT 0,
  from_deleted INTEGER NOT NULL DEFAULT 0,
  subject     TEXT NOT NULL,
  body        TEXT,
  kind        TEXT NOT NULL DEFAULT 'message',
  ref_id      INTEGER,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  read_at     TEXT
);
CREATE INDEX IF NOT EXISTS telegrams_to_idx ON telegrams (to_id, created_at DESC);

-- Carnet d'adresses du Télégraphe.
CREATE TABLE IF NOT EXISTS telegram_contacts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id    TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
  number      TEXT NOT NULL,
  label       TEXT NOT NULL,
  UNIQUE (owner_id, number)
);

-- Actions joueurs (/me, /do) : visibles 2 minutes sur la page Actions.
CREATE TABLE IF NOT EXISTS player_actions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  author_id   TEXT NOT NULL,
  kind        TEXT NOT NULL,
  text        TEXT NOT NULL,
  anonymous   INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS player_actions_time_idx ON player_actions (created_at);

-- ---------- Banque ----------
-- Une banque = une entreprise de type « banque ». reserve_cents : les espèces vraiment présentes dans le coffre central.
-- endowment_cents : la part versée par le staff (la direction ne peut pas la prendre).
CREATE TABLE IF NOT EXISTS bank_state (
  company_id       INTEGER PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
  reserve_cents    INTEGER NOT NULL DEFAULT 0 CHECK (reserve_cents >= 0),
  endowment_cents  INTEGER NOT NULL DEFAULT 0,
  loan_rate        REAL NOT NULL DEFAULT 10,
  mortgage_rate    REAL NOT NULL DEFAULT 5,
  safe_price_cents INTEGER NOT NULL DEFAULT 500
);

-- Comptes : un par personnage et par banque.
CREATE TABLE IF NOT EXISTS bank_accounts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id    INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  character_id  INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  number        TEXT NOT NULL UNIQUE,
  balance_cents INTEGER NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
  opened_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (company_id, character_id)
);

-- Registre : chaque mouvement de compte ou d'espèces, avec les soldes après coup.
CREATE TABLE IF NOT EXISTS bank_ops (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id    INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  account_id    INTEGER REFERENCES bank_accounts(id) ON DELETE SET NULL,
  client_name   TEXT,
  kind          TEXT NOT NULL,
  label         TEXT NOT NULL,
  amount_cents  INTEGER NOT NULL DEFAULT 0,
  balance_after INTEGER,
  reserve_delta INTEGER NOT NULL DEFAULT 0,
  reserve_after INTEGER NOT NULL,
  actor_id      TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS bank_ops_company_idx ON bank_ops (company_id, id DESC);
CREATE INDEX IF NOT EXISTS bank_ops_account_idx ON bank_ops (account_id, id DESC);

-- Prêts et hypothèques. status : pending, active, repaid, refused, cancelled, seized.
CREATE TABLE IF NOT EXISTS bank_loans (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id           INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  character_id         INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  kind                 TEXT NOT NULL,
  principal_cents      INTEGER NOT NULL,
  interest_cents       INTEGER NOT NULL,
  principal_left       INTEGER NOT NULL,
  interest_left        INTEGER NOT NULL,
  rate                 REAL NOT NULL,
  days                 INTEGER NOT NULL,
  reason               TEXT,
  property             TEXT,
  property_city        TEXT,
  property_value_cents INTEGER,
  status               TEXT NOT NULL DEFAULT 'pending',
  decided_by           TEXT,
  created_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  decided_at           TEXT,
  due_at               TEXT
);
CREATE INDEX IF NOT EXISTS bank_loans_company_idx ON bank_loans (company_id, status);

-- Chèques. status : issued, cashed, cancelled, bounced (sans provision, peut être représenté).
CREATE TABLE IF NOT EXISTS bank_cheques (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id   INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  account_id   INTEGER NOT NULL REFERENCES bank_accounts(id) ON DELETE CASCADE,
  payee_id     INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  amount_cents INTEGER NOT NULL,
  memo         TEXT,
  status       TEXT NOT NULL DEFAULT 'issued',
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  cashed_at    TEXT
);
CREATE INDEX IF NOT EXISTS bank_cheques_payee_idx ON bank_cheques (payee_id, status);

-- Coffres privés : le contenu n'est visible que par leur titulaire.
CREATE TABLE IF NOT EXISTS bank_safes (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id   INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  opened_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (company_id, character_id)
);
CREATE TABLE IF NOT EXISTS bank_safe_items (
  safe_id  INTEGER NOT NULL REFERENCES bank_safes(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (safe_id, item_key)
);

-- Carte : entreprises, lieux, noms des villes et des comtés. x et y vont de 0 à 1.
-- kind : 'entreprise', 'lieu', 'ville' ou 'comte' (outline = contour du comté, en JSON).
CREATE TABLE IF NOT EXISTS map_places (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  kind        TEXT NOT NULL,
  icon        TEXT,
  name        TEXT,
  description TEXT,
  x           REAL NOT NULL,
  y           REAL NOT NULL,
  outline     TEXT,
  company_id  INTEGER UNIQUE REFERENCES companies(id) ON DELETE CASCADE,
  created_by  TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Carte : repères personnels. kind : 'repere', 'destination' (une seule) ou 'recu' (envoyé par un joueur).
CREATE TABLE IF NOT EXISTS map_pins (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id    TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
  kind        TEXT NOT NULL,
  label       TEXT NOT NULL,
  x           REAL NOT NULL,
  y           REAL NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS map_pins_owner_idx ON map_pins (owner_id);

-- Alertes des médecins : le lieu d'un coma. status : 'open', 'taken' (medic_id), 'done' ou 'cancelled'.
CREATE TABLE IF NOT EXISTS medic_alerts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  x            REAL NOT NULL,
  y            REAL NOT NULL,
  place        TEXT NOT NULL,
  reason       TEXT NOT NULL,
  coma_until   TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'open',
  medic_id     TEXT,
  created_by   TEXT,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  taken_at     TEXT,
  done_at      TEXT
);
CREATE INDEX IF NOT EXISTS medic_alerts_status_idx ON medic_alerts (status, coma_until);

CREATE TABLE IF NOT EXISTS map_settings (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL
);
`;

// Colonnes ajoutées après coup : ajoutées aux bases déjà créées (sans effet si elles existent).
export const MIGRATIONS = [
  'ALTER TABLE users ADD COLUMN is_moderator INTEGER NOT NULL DEFAULT 0',
  'ALTER TABLE companies ADD COLUMN city TEXT',
  'ALTER TABLE companies ADD COLUMN description TEXT',
  'ALTER TABLE companies ADD COLUMN is_open INTEGER NOT NULL DEFAULT 0',
  'ALTER TABLE characters ADD COLUMN coma_until TEXT',
  'ALTER TABLE characters ADD COLUMN coma_reason TEXT',
  'ALTER TABLE characters ADD COLUMN coma_by TEXT',
  'ALTER TABLE characters ADD COLUMN telegram_number TEXT',
  'CREATE UNIQUE INDEX IF NOT EXISTS characters_telegram_idx ON characters (telegram_number)',
];
