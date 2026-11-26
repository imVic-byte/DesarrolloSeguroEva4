import 'dotenv/config';
import { loadConfig } from './config.js';
import { createPool } from './db.js';
import { PgRepository } from './pgRepository.js';
import { createApp } from './app.js';

const config = loadConfig();
const pool = createPool(config);
const app = createApp(new PgRepository(pool), config);

const server = app.listen(config.PORT, config.HOST, () => {
  console.info(`[pnk] API escuchando en http://${config.HOST}:${config.PORT} (${config.NODE_ENV})`);
});

function apagar(signal: string) {
  console.info(`[pnk] ${signal} recibido, cerrando...`);
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
}
process.on('SIGTERM', () => apagar('SIGTERM'));
process.on('SIGINT', () => apagar('SIGINT'));
