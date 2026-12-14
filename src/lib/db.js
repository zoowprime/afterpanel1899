import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SCHEMA, MIGRATIONS } from '@/db/schema';

// Base SQLite : un seul fichier dans DATA_DIR (le disque Render, monté sur /var/data).
// Le bot et le panel tournent dans le même service et partagent ce dossier.
const g = globalThis;

function open() {
  if (!g.__afterDb) {
    const dir = process.env.DATA_DIR || path.join(process.cwd(), 'data');
    fs.mkdirSync(dir, { recursive: true });
    const db = new DatabaseSync(path.join(dir, 'afterstory.db'));
    db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    db.exec(SCHEMA);
    for (const m of MIGRATIONS) {
      try { db.exec(m); } catch (err) { if (!/duplicate column/i.test(err.message)) throw err; }
    }
    g.__afterDb = db;
  }
  return g.__afterDb;
}

// Petit traducteur : le code écrit ses requêtes avec $1, $2… et NOW().
const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";
function sql(text) {
  return text.replace(/\$(\d+)/g, '?$1').replace(/NOW\(\)/g, NOW).replace(/\s+FOR UPDATE/g, '');
}
function bind(params = []) {
  return params.map((v) => (typeof v === 'boolean' ? (v ? 1 : 0) : v === undefined ? null : v));
}
function run(db, text, params) {
  const stmt = db.prepare(sql(text));
  const head = text.trim().slice(0, 6).toUpperCase();
  if (head === 'SELECT' || /RETURNING/i.test(text)) return { rows: stmt.all(...bind(params)) };
  const r = stmt.run(...bind(params));
  return { rows: [], rowCount: Number(r.changes) };
}

// Une seule transaction à la fois : les autres requêtes attendent leur tour.
let lock = Promise.resolve();
function exclusive(fn) {
  const result = lock.then(fn, fn);
  lock = result.catch(() => {});
  return result;
}

export function query(text, params) {
  return exclusive(() => run(open(), text, params));
}

/** Exécute fn(client) dans une transaction (client.query a la même forme que query). */
export function transaction(fn) {
  return exclusive(async () => {
    const db = open();
    const client = { query: async (text, params) => run(db, text, params) };
    db.exec('BEGIN IMMEDIATE');
    try {
      const out = await fn(client);
      db.exec('COMMIT');
      return out;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });
}
