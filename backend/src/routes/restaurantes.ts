import { Router } from 'express';
import type { Config } from '../config.js';
import type { Repository } from '../types.js';
import { comentarioSchema, idParam } from '../schemas.js';
import { HttpError } from '../middleware/errors.js';
import { requireAuth } from '../middleware/auth.js';

export function restaurantesRouter(repo: Repository, config: Config): Router {
  const router = Router();

  async function restauranteOr404(rawId: unknown) {
    const id = idParam.parse(rawId);
    const r = await repo.getRestaurante(id);
    if (!r) throw new HttpError(404, 'Restaurante no encontrado');
    return r;
  }

  router.get('/', async (_req, res) => {
    res.json({ restaurantes: await repo.listRestaurantes() });
  });

  router.get('/:id', async (req, res) => {
    res.json({ restaurante: await restauranteOr404(req.params.id) });
  });

  router.get('/:id/menu', async (req, res) => {
    const r = await restauranteOr404(req.params.id);
    res.json(await repo.getMenu(r.id));
  });

  router.get('/:id/comentarios', async (req, res) => {
    const r = await restauranteOr404(req.params.id);
    res.json({ comentarios: await repo.listComentarios(r.id) });
  });

  // El autor se toma SIEMPRE del token, nunca del cuerpo de la peticion
  router.post('/:id/comentarios', requireAuth(config.JWT_SECRET), async (req, res) => {
    const r = await restauranteOr404(req.params.id);
    const { comentario } = comentarioSchema.parse(req.body);
    const creado = await repo.createComentario(req.user!.id, r.id, comentario);
    res.status(201).json({ comentario: creado });
  });

  return router;
}
