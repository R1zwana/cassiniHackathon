/**
 * PostgreSQL connection pool singleton.
 * Uses pg-pool with config from environment.
 */

import pg from 'pg';
import { config } from '../config/index.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: config.dbPoolMax,
  idleTimeoutMillis: config.dbPoolIdleTimeout,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('Unexpected pg pool error:', err);
});

/**
 * Gracefully end the pool on process shutdown.
 */
export async function closePool(): Promise<void> {
  await pool.end();
}
