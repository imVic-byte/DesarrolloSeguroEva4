import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import type { Rol } from '../types.js';
import { HttpError } from './errors.js';

export interface AuthUser {
  id: number;
  rol: Rol;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

const ISSUER = 'pnksecurity-api';

export function signToken(user: AuthUser, secret: string, expiresIn: string): string {
  return jwt.sign({ rol: user.rol }, secret, {
    subject: String(user.id),
    issuer: ISSUER,
    algorithm: 'HS256',
    expiresIn: expiresIn as jwt.SignOptions['expiresIn'],
  });
}

/** Exige un token JWT valido en el encabezado Authorization: Bearer <token>. */
export function requireAuth(secret: string): RequestHandler {
  return (req, _res, next) => {
    const header = req.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      next(new HttpError(401, 'Autenticacion requerida'));
      return;
    }
    try {
      const payload = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: ISSUER }) as jwt.JwtPayload;
      const id = Number(payload.sub);
      const rol = payload.rol;
      if (!Number.isInteger(id) || id <= 0 || (rol !== 'admin' && rol !== 'cliente')) {
        throw new Error('payload invalido');
      }
      req.user = { id, rol };
      next();
    } catch {
      next(new HttpError(401, 'Token invalido o expirado'));
    }
  };
}

/** Autorizacion por rol. Debe ir despues de requireAuth. */
export function requireRole(...roles: Rol[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.rol)) {
      next(new HttpError(403, 'No tiene permisos para esta accion'));
      return;
    }
    next();
  };
}
