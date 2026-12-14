import pg from 'pg';
import { env } from './env';
import { SCHEMA } from '@/db/schema';

// Les dates (DATE) restent du texte "AAAA-MM-JJ", sans décalage de fuseau horaire.
pg.types.setTypeParser(1082, (v) => v);

// Une seule connexion partagée, même quand Next recharge les fichiers en dev.
const g = globalThis;

function pool() {
  if (!g.__afterPool) {
    const url = env.databaseUrl;
    const local = /localhost|127\.0\.0\.1/.test(url);
    g.__afterPool = new pg.Pool({
      connectionString: url,
      // Render impose SSL pour les connexions externes.
      ssl: local ? false : { rejectUnauthorized: false },
      max: 5,
    });
    g.__afterSchema = g.__afterPool.query(SCHEMA).catch((err) => {
      g.__afterSchema = null;
      throw err;
    });
  }
  return g.__afterPool;
}

async function ready() {
  const p = pool();
  if (!g.__afterSchema) g.__afterSchema = p.query(SCHEMA);
  await g.__afterSchema;
  return p;
}

export async function query(text, params) {
  const p = await ready();
  return p.query(text, params);
}

/** Exécute fn(client) dans une transaction. */
export async function transaction(fn) {
  const p = await ready();
  const client = await p.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
