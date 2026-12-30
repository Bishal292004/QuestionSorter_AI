import pg from 'pg';
import { env, getSetupStatus } from './env.js';
import { logger } from '../utils/logger.js';

const { Pool } = pg;
const setupStatus = getSetupStatus();

export const pool = setupStatus.databaseConfigured
  ? new Pool({
      connectionString: env.databaseUrl,
      ssl: env.databaseUrl.includes('localhost') ? false : { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30000,
    })
  : null;

if (pool) {
  pool.on('error', (err) => {
    logger.error('database', 'Unexpected PostgreSQL pool error', { message: err.message });
  });
}

export async function query(text, params = []) {
  if (!pool) {
    throw new Error('PostgreSQL DATABASE_URL is not configured.');
  }
  return pool.query(text, params);
}

export async function withTransaction(fn) {
  if (!pool) {
    throw new Error('PostgreSQL DATABASE_URL is not configured.');
  }
  const client = await pool.connect();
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
