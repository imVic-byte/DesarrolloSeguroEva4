import { readFileSync } from 'node:fs';
import pg from 'pg';
import type { Config } from './config.js';

export function createPool(config: Config): pg.Pool {
  const ssl = config.DB_SSL
    ? {
        rejectUnauthorized: true,
        ca: config.DB_SSL_CA_FILE ? readFileSync(config.DB_SSL_CA_FILE, 'utf8') : undefined,
      }
    : undefined;
  const pool = config.DATABASE_URL
    ? new pg.Pool({ connectionString: config.DATABASE_URL, ssl, max: 10 })
    : new pg.Pool({
        host: config.DB_HOST,
        port: config.DB_PORT,
        user: config.DB_USER,
        password: config.DB_PASS,
        database: config.DB_NAME,
        ssl,
        max: 10,
      });
  pool.on('error', (err) => console.error('[db] error en conexion inactiva:', err.message));
  return pool;
}
