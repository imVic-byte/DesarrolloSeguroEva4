import { Router } from 'express';
import type { Config } from '../config.js';
import type { Pedido, Repository } from '../types.js';
import { estadoPedidoSchema, idParam, pedidoSchema } from '../schemas.js';
import { HttpError } from '../middleware/errors.js';
import { requireAuth, requireRole, type AuthUser } from '../middleware/auth.js';

/** Un cliente solo ve sus propios pedidos; el admin puede ver todos. */
function puedeVer(user: AuthUser, pedido: Pedido): boolean {
  return user.rol === 'admin' || pedido.usuarioId === user.id;
}

export function pedidosRouter(repo: Repository, config: Config): Router {
  const router = Router();
  router.use(requireAuth(config.JWT_SECRET));

  router.post('/', async (req, res) => {
    const data = pedidoSchema.parse(req.body);
    const restaurante = await repo.getRestaurante(data.restauranteId);
    if (!restaurante) throw new HttpError(400, 'Restaurante no valido');

    // Agrupar cantidades por item (evita lineas duplicadas)
    const cantidades = new Map<number, number>();
    for (const l of data.items) cantidades.set(l.itemId, (cantidades.get(l.itemId) ?? 0) + l.cantidad);
    if ([...cantidades.values()].some((c) => c > 50)) throw new HttpError(400, 'Cantidad maxima por item: 50');

    // Los precios se leen de la BD; el cliente nunca decide el precio
    const items = await repo.getItemsDeRestaurante(restaurante.id, [...cantidades.keys()]);
    if (items.length !== cantidades.size) {
      throw new HttpError(400, 'Uno o mas items no existen o no pertenecen a este restaurante');
    }
    const lineas = items.map((i) => ({ itemId: i.id, cantidad: cantidades.get(i.id)!, precioUnitario: i.precio }));
    const pedido = await repo.createPedido(req.user!.id, restaurante.id, lineas);
    res.status(201).json({ pedido });
  });

  router.get('/', async (req, res) => {
    res.json({ pedidos: await repo.listPedidosDeUsuario(req.user!.id) });
  });

  router.get('/:id', async (req, res) => {
    const pedido = await repo.getPedido(idParam.parse(req.params.id));
    if (!pedido) throw new HttpError(404, 'Pedido no encontrado');
    if (!puedeVer(req.user!, pedido)) {
      console.warn(`[authz] usuario=${req.user!.id} intento ver pedido=${pedido.id} ajeno`);
      throw new HttpError(403, 'No tiene permisos para ver este pedido');
    }
    res.json({ pedido });
  });

  // Solo administradores cambian el estado de un pedido
  router.patch('/:id/estado', requireRole('admin'), async (req, res) => {
    const id = idParam.parse(req.params.id);
    const { estado } = estadoPedidoSchema.parse(req.body);
    const pedido = await repo.updateEstadoPedido(id, estado);
    if (!pedido) throw new HttpError(404, 'Pedido no encontrado');
    res.json({ pedido });
  });

  return router;
}
