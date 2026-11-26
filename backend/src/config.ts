import { z } from 'zod';

/**
 * Configuracion leida SOLO desde variables de entorno (nunca credenciales en el codigo).
 * Si falta algo obligatorio, la API no arranca y lo indica en el log.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default('127.0.0.1'),

  // Base de datos: DATABASE_URL o las variables DB_* por separado
  DATABASE_URL: z.string().optional(),
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().int().default(5432),
  DB_USER: z.string().default('pnk_app_user'),
  DB_PASS: z.string().default(''),
  DB_NAME: z.string().default('pnksecurity'),
  // En RDS usar DB_SSL=true
  DB_SSL: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  // Ruta al bundle de certificados de RDS (global-bundle.pem) para validar el servidor
  DB_SSL_CA_FILE: z.string().optional(),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  JWT_EXPIRES_IN: z.string().default('1h'),

  // Origen permitido para CORS (URL del frontend). Separar varios con coma.
  FRONTEND_ORIGIN: z.string().default('http://localhost:5173'),
  // Proxies de confianza (Nginx local / ALB en red privada)
  TRUST_PROXY: z.string().default('loopback, linklocal, uniquelocal'),
});

export type Config = z.infer<typeof envSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const detalle = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Configuracion invalida: ${detalle}`);
  }
  return parsed.data;
}
