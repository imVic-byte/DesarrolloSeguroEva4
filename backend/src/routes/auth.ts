import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import type { Config } from '../config.js';
import type { Repository } from '../types.js';
import { loginSchema, registerSchema } from '../schemas.js';
import { HttpError } from '../middleware/errors.js';
import { requireAuth, signToken } from '../middleware/auth.js';

// Hash de relleno: se compara aunque el usuario no exista, para no revelar
// por tiempo de respuesta que emails estan registrados.
const DUMMY_HASH = bcrypt.hashSync('pnk-dummy-password', 10);
const BCRYPT_COST = 12;

export function authRouter(repo: Repository, config: Config): Router {
  const router = Router();

  // Limite contra fuerza bruta: 10 intentos cada 15 minutos por IP
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.NODE_ENV === 'test' ? 1000 : 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Demasiados intentos. Intente nuevamente en unos minutos.' },
  });

  router.post('/register', loginLimiter, async (req, res) => {
    const data = registerSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(data.password, BCRYPT_COST);
    const usuario = await repo.createUser({ nombre: data.nombre, email: data.email, passwordHash });
    if (!usuario) throw new HttpError(409, 'El email ya esta registrado');
    res.status(201).json({ usuario });
  });

  router.post('/login', loginLimiter, async (req, res) => {
    const data = loginSchema.parse(req.body);
    const user = await repo.findUserByEmail(data.email);
    const ok = await bcrypt.compare(data.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok || !user.activo) {
      console.warn(`[auth] login fallido para ${data.email} desde ${req.ip}`);
      throw new HttpError(401, 'Credenciales invalidas');
    }
    const token = signToken({ id: user.id, rol: user.rol }, config.JWT_SECRET, config.JWT_EXPIRES_IN);
    console.info(`[auth] login correcto usuario=${user.id} desde ${req.ip}`);
    const { passwordHash: _omit, ...usuario } = user;
    res.json({ token, usuario });
  });

  router.get('/me', requireAuth(config.JWT_SECRET), async (req, res) => {
    const usuario = await repo.findUserById(req.user!.id);
    if (!usuario || !usuario.activo) throw new HttpError(401, 'Usuario no valido');
    res.json({ usuario });
  });

  return router;
}
