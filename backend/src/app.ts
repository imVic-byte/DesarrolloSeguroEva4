import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import type { Config } from './config.js';
import type { Repository } from './types.js';
import { authRouter } from './routes/auth.js';
import { restaurantesRouter } from './routes/restaurantes.js';
import { pedidosRouter } from './routes/pedidos.js';
import { errorHandler, notFound } from './middleware/errors.js';

export function createApp(repo: Repository, config: Config): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', config.TRUST_PROXY);

  // Cabeceras HTTP seguras (CSP, HSTS, X-Content-Type-Options, etc.)
  app.use(helmet());

  // CORS restringido al origen real del frontend
  const origins = config.FRONTEND_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);
  app.use(cors({ origin: origins, methods: ['GET', 'POST', 'PATCH'], allowedHeaders: ['Content-Type', 'Authorization'] }));

  app.use(express.json({ limit: '10kb' }));

  // Log de acceso (sin cuerpos ni tokens)
  if (config.NODE_ENV !== 'test') {
    app.use((req, res, next) => {
      const inicio = Date.now();
      res.on('finish', () => {
        console.info(`[http] ${req.ip} ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - inicio}ms`);
      });
      next();
    });
  }

  // Endpoint de salud para el health check del ALB y la verificacion del despliegue
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRouter(repo, config));
  app.use('/api/restaurantes', restaurantesRouter(repo, config));
  app.use('/api/pedidos', pedidosRouter(repo, config));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
