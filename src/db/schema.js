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
  cuffed_until     TEXT,
  cuffed_by        TEXT,
  jail_until       TEXT,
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

-- ---------- Métiers : socle commun ----------
-- Services pointés. wage_cents : salaire par heure au moment du pointage. owed_cents : gagné, paid_cents : déjà versé.
CREATE TABLE IF NOT EXISTS shifts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id  INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  discord_id  TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
  wage_cents  INTEGER NOT NULL DEFAULT 0,
  started_at  TEXT NOT NULL,
  ended_at    TEXT,
  owed_cents  INTEGER NOT NULL DEFAULT 0,
  paid_cents  INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS shifts_open_idx ON shifts (discord_id) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS shifts_company_idx ON shifts (company_id, ended_at);

-- Livre de caisse : chaque mouvement, avec ce qu'il reste après.
CREATE TABLE IF NOT EXISTS company_ops (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id   INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  kind         TEXT NOT NULL,
  label        TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  cash_after   INTEGER NOT NULL,
  actor_id     TEXT,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS company_ops_idx ON company_ops (company_id, id DESC);

-- Tarifs fixés par la direction.
CREATE TABLE IF NOT EXISTS company_prices (
  company_id  INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  item_key    TEXT NOT NULL,
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  PRIMARY KEY (company_id, item_key)
);

-- Atelier. status : open (geste en cours), waiting (sèche, pousse, vieillit), done, cancelled.
-- inputs et outputs en JSON : { "charbon_brut": 5 }.
CREATE TABLE IF NOT EXISTS workshop_jobs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id  INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  discord_id  TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
  recipe_key  TEXT NOT NULL,
  inputs      TEXT NOT NULL,
  outputs     TEXT,
  quality     TEXT,
  status      TEXT NOT NULL DEFAULT 'open',
  started_at  TEXT NOT NULL,
  ready_at    TEXT,
  ended_at    TEXT
);
CREATE INDEX IF NOT EXISTS workshop_jobs_idx ON workshop_jobs (company_id, status);

-- Notes du comptoir. status : pending, paid, refused, cancelled.
-- lines en JSON : [{ key ou label, qty, cents }] (cents = prix d'une unité).
CREATE TABLE IF NOT EXISTS bills (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id  INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  seller_id   TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
  client_id   TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
  lines       TEXT NOT NULL,
  total_cents INTEGER NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending',
  created_at  TEXT NOT NULL,
  decided_at  TEXT
);
CREATE INDEX IF NOT EXISTS bills_client_idx ON bills (client_id, status);
CREATE INDEX IF NOT EXISTS bills_company_idx ON bills (company_id, id DESC);

-- Commandes entre entreprises. status : pending, accepted, shipped (en route), received, refused, cancelled, returned.
CREATE TABLE IF NOT EXISTS company_orders (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  buyer_id    INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  seller_id   INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  lines       TEXT NOT NULL,
  total_cents INTEGER NOT NULL,
  note        TEXT,
  status      TEXT NOT NULL DEFAULT 'pending',
  created_by  TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS company_orders_buyer_idx ON company_orders (buyer_id, status);
CREATE INDEX IF NOT EXISTS company_orders_seller_idx ON company_orders (seller_id, status);

-- ---------- Police ----------
-- Avis de recherche. La prime est mise de côté dès l'affichage (sortie de la caisse du poste).
-- status : open, paid (prime versée), closed (retiré), expired.
CREATE TABLE IF NOT EXISTS wanted (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id   INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  character_id INTEGER REFERENCES characters(id) ON DELETE SET NULL,
  name         TEXT NOT NULL,
  crimes       TEXT NOT NULL,
  description  TEXT,
  last_seen    TEXT,
  alive_only   INTEGER NOT NULL DEFAULT 1,
  reward_cents INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'open',
  paid_to      TEXT,
  created_by   TEXT,
  created_name TEXT,
  created_at   TEXT NOT NULL,
  closed_at    TEXT
);
CREATE INDEX IF NOT EXISTS wanted_status_idx ON wanted (status);

-- Sanctions : le casier. minutes = 0 pour une simple amende ou un avertissement. charges en JSON : ["Vol simple"].
-- released_at est rempli seulement en cas de sortie avant l'heure (caution, libération).
CREATE TABLE IF NOT EXISTS arrests (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id   INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  officer_id     TEXT,
  officer_name   TEXT,
  charges        TEXT NOT NULL,
  details        TEXT,
  fine_cents     INTEGER NOT NULL DEFAULT 0,
  minutes        INTEGER NOT NULL DEFAULT 0,
  bail_cents     INTEGER NOT NULL DEFAULT 0,
  worked_min     INTEGER NOT NULL DEFAULT 0,
  work_started   TEXT,
  work_ended     TEXT,
  release_reason TEXT,
  released_at    TEXT,
  created_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS arrests_character_idx ON arrests (character_id, id DESC);

-- Amendes. status : pending, paid, cancelled.
CREATE TABLE IF NOT EXISTS fines (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  amount_cents INTEGER NOT NULL,
  reason       TEXT NOT NULL,
  officer_name TEXT,
  status       TEXT NOT NULL DEFAULT 'pending',
  created_at   TEXT NOT NULL,
  paid_at      TEXT
);
CREATE INDEX IF NOT EXISTS fines_character_idx ON fines (character_id, status);

-- Scellés : ce qui a été saisi et attend une décision (objet, ou argent si item_key est vide).
CREATE TABLE IF NOT EXISTS evidence (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id   INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  character_id INTEGER REFERENCES characters(id) ON DELETE SET NULL,
  owner_name   TEXT NOT NULL,
  item_key     TEXT,
  quantity     INTEGER NOT NULL DEFAULT 0,
  cash_cents   INTEGER NOT NULL DEFAULT 0,
  officer_name TEXT,
  created_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS police_notes (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  author_id    TEXT,
  author_name  TEXT,
  text         TEXT NOT NULL,
  created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS police_notes_idx ON police_notes (character_id, id DESC);

-- Appels à la police. caller_name vide = témoin anonyme. status : open, taken, done.
CREATE TABLE IF NOT EXISTS police_calls (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  caller_id   TEXT NOT NULL,
  caller_name TEXT,
  x           REAL NOT NULL,
  y           REAL NOT NULL,
  place       TEXT NOT NULL,
  reason      TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open',
  officer_id  TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS police_calls_idx ON police_calls (status, created_at);

-- ---------- Gouvernement ----------
-- Lois. status : proposed, active, refused, repealed. replaces : la loi remplacée à la signature.
CREATE TABLE IF NOT EXISTS laws (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  category    TEXT NOT NULL,
  title       TEXT NOT NULL,
  text        TEXT NOT NULL,
  fine_cents  INTEGER NOT NULL DEFAULT 0,
  jail_min    INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'proposed',
  replaces    INTEGER,
  author_name TEXT,
  signed_by   TEXT,
  created_at  TEXT NOT NULL,
  decided_at  TEXT
);
CREATE TABLE IF NOT EXISTS law_votes (
  law_id     INTEGER NOT NULL REFERENCES laws(id) ON DELETE CASCADE,
  discord_id TEXT NOT NULL,
  vote       INTEGER NOT NULL,
  PRIMARY KEY (law_id, discord_id)
);

-- Licences. status : pending, active, refused, suspended. Le droit est payé à la demande, rendu si elle est refusée.
CREATE TABLE IF NOT EXISTS permits (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  kind         TEXT NOT NULL,
  message      TEXT,
  fee_cents    INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'pending',
  decided_by   TEXT,
  created_at   TEXT NOT NULL,
  decided_at   TEXT,
  expires_at   TEXT
);
CREATE INDEX IF NOT EXISTS permits_character_idx ON permits (character_id, status);

-- auto = 1 : publiée par le panel (changement de taxe), ne compte pas dans la limite du jour.
CREATE TABLE IF NOT EXISTS proclamations (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  author_name TEXT,
  auto        INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS petitions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  author_id   TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  answer      TEXT,
  answered_by TEXT,
  created_at  TEXT NOT NULL,
  answered_at TEXT
);
CREATE TABLE IF NOT EXISTS petition_signatures (
  petition_id INTEGER NOT NULL REFERENCES petitions(id) ON DELETE CASCADE,
  discord_id  TEXT NOT NULL,
  PRIMARY KEY (petition_id, discord_id)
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
  'ALTER TABLE characters ADD COLUMN cuffed_until TEXT',
  'ALTER TABLE characters ADD COLUMN cuffed_by TEXT',
  'ALTER TABLE characters ADD COLUMN jail_until TEXT',
  // Caisse : NULL tant qu'elle n'a pas reçu sa mise de départ (voir openTill dans src/lib/metier.js).
  'ALTER TABLE companies ADD COLUMN cash_cents INTEGER',
  'ALTER TABLE company_grades ADD COLUMN wage_cents INTEGER NOT NULL DEFAULT 0',
  'CREATE UNIQUE INDEX IF NOT EXISTS characters_telegram_idx ON characters (telegram_number)',
];
