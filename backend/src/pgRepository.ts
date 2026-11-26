import type pg from 'pg';
import type {
  Comentario,
  EstadoPedido,
  Item,
  Menu,
  Pedido,
  Repository,
  Restaurante,
  Usuario,
  UsuarioConHash,
} from './types.js';

/** Implementacion PostgreSQL. TODAS las consultas son parametrizadas ($1, $2...). */
export class PgRepository implements Repository {
  constructor(private readonly pool: pg.Pool) {}

  async findUserByEmail(email: string): Promise<UsuarioConHash | null> {
    const { rows } = await this.pool.query(
      `SELECT id, nombre, email, rol, activo, password_hash AS "passwordHash"
         FROM usuarios WHERE lower(email) = lower($1) LIMIT 1`,
      [email],
    );
    return rows[0] ?? null;
  }

  async findUserById(id: number): Promise<Usuario | null> {
    const { rows } = await this.pool.query(
      'SELECT id, nombre, email, rol, activo FROM usuarios WHERE id = $1',
      [id],
    );
    return rows[0] ?? null;
  }

  async createUser(data: { nombre: string; email: string; passwordHash: string }): Promise<Usuario | null> {
    const { rows } = await this.pool.query(
      `INSERT INTO usuarios (nombre, email, password_hash, rol)
       VALUES ($1, $2, $3, 'cliente')
       ON CONFLICT DO NOTHING
       RETURNING id, nombre, email, rol, activo`,
      [data.nombre, data.email, data.passwordHash],
    );
    return rows[0] ?? null;
  }

  async listRestaurantes(): Promise<Restaurante[]> {
    const { rows } = await this.pool.query(
      `${RESTAURANTE_SELECT} WHERE r.eliminado IS NULL ORDER BY r.id`,
    );
    return rows;
  }

  async getRestaurante(id: number): Promise<Restaurante | null> {
    const { rows } = await this.pool.query(`${RESTAURANTE_SELECT} WHERE r.id = $1 AND r.eliminado IS NULL`, [id]);
    return rows[0] ?? null;
  }

  async getMenu(restauranteId: number): Promise<Menu> {
    const { rows } = await this.pool.query(
      `SELECT ca.id AS carta_id, ca.nombre AS carta_nombre,
              c.id AS categoria_id, c.nombre AS categoria_nombre,
              i.id, i.nombre, i.descripcion, i.tiempo, i.observaciones, i.precio,
              i.puntuacion, i.foto, i.destacado
         FROM cartas ca
         JOIN categorias c ON c.carta_id = ca.id AND c.visible AND c.eliminado IS NULL
         JOIN items i      ON i.categoria_id = c.id AND i.visible AND i.eliminado IS NULL
        WHERE ca.restaurante_id = $1 AND ca.visible AND ca.eliminada IS NULL
        ORDER BY ca.orden NULLS LAST, ca.id, c.orden NULLS LAST, c.id, i.orden NULLS LAST, i.id`,
      [restauranteId],
    );
    const cartas = new Map<number, Menu['cartas'][number]>();
    const destacados: Item[] = [];
    for (const r of rows) {
      let carta = cartas.get(r.carta_id);
      if (!carta) {
        carta = { id: r.carta_id, nombre: r.carta_nombre, categorias: [] };
        cartas.set(r.carta_id, carta);
      }
      let cat = carta.categorias.find((c) => c.id === r.categoria_id);
      if (!cat) {
        cat = { id: r.categoria_id, nombre: r.categoria_nombre, items: [] };
        carta.categorias.push(cat);
      }
      const item: Item = {
        id: r.id,
        nombre: r.nombre,
        descripcion: r.descripcion,
        tiempo: r.tiempo,
        observaciones: r.observaciones,
        precio: r.precio,
        puntuacion: r.puntuacion,
        foto: r.foto,
        destacado: r.destacado,
      };
      cat.items.push(item);
      if (item.destacado) destacados.push(item);
    }
    return { destacados, cartas: [...cartas.values()] };
  }

  async listComentarios(restauranteId: number): Promise<Comentario[]> {
    const { rows } = await this.pool.query(
      `SELECT co.id, u.nombre AS usuario, co.comentario, co.creado
         FROM comentarios co JOIN usuarios u ON u.id = co.usuario_id
        WHERE co.restaurante_id = $1
        ORDER BY co.creado DESC LIMIT 100`,
      [restauranteId],
    );
    return rows;
  }

  async createComentario(usuarioId: number, restauranteId: number, comentario: string): Promise<Comentario> {
    const { rows } = await this.pool.query(
      `WITH nuevo AS (
         INSERT INTO comentarios (usuario_id, restaurante_id, comentario) VALUES ($1, $2, $3)
         RETURNING id, usuario_id, comentario, creado)
       SELECT nuevo.id, u.nombre AS usuario, nuevo.comentario, nuevo.creado
         FROM nuevo JOIN usuarios u ON u.id = nuevo.usuario_id`,
      [usuarioId, restauranteId, comentario],
    );
    return rows[0];
  }

  async getItemsDeRestaurante(restauranteId: number, itemIds: number[]): Promise<Item[]> {
    const { rows } = await this.pool.query(
      `SELECT i.id, i.nombre, i.descripcion, i.tiempo, i.observaciones, i.precio, i.puntuacion, i.foto, i.destacado
         FROM items i
         JOIN categorias c ON c.id = i.categoria_id AND c.visible AND c.eliminado IS NULL
         JOIN cartas ca    ON ca.id = c.carta_id AND ca.visible AND ca.eliminada IS NULL
        WHERE ca.restaurante_id = $1 AND i.id = ANY($2::int[]) AND i.visible AND i.eliminado IS NULL`,
      [restauranteId, itemIds],
    );
    return rows;
  }

  async createPedido(
    usuarioId: number,
    restauranteId: number,
    lineas: { itemId: number; cantidad: number; precioUnitario: number }[],
  ): Promise<Pedido> {
    const total = lineas.reduce((s, l) => s + l.cantidad * l.precioUnitario, 0);
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        'INSERT INTO pedidos (usuario_id, restaurante_id, total) VALUES ($1, $2, $3) RETURNING id',
        [usuarioId, restauranteId, total],
      );
      const pedidoId: number = rows[0].id;
      for (const l of lineas) {
        await client.query(
          'INSERT INTO pedido_items (pedido_id, item_id, cantidad, precio_unitario) VALUES ($1, $2, $3, $4)',
          [pedidoId, l.itemId, l.cantidad, l.precioUnitario],
        );
      }
      await client.query('COMMIT');
      return (await this.getPedido(pedidoId))!;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async listPedidosDeUsuario(usuarioId: number): Promise<Pedido[]> {
    const { rows } = await this.pool.query(
      'SELECT id FROM pedidos WHERE usuario_id = $1 ORDER BY creado DESC LIMIT 50',
      [usuarioId],
    );
    const pedidos: Pedido[] = [];
    for (const r of rows) pedidos.push((await this.getPedido(r.id))!);
    return pedidos;
  }

  async getPedido(id: number): Promise<Pedido | null> {
    const { rows } = await this.pool.query(
      `SELECT id, usuario_id AS "usuarioId", restaurante_id AS "restauranteId", total, estado, creado
         FROM pedidos WHERE id = $1`,
      [id],
    );
    if (!rows[0]) return null;
    const lineas = await this.pool.query(
      `SELECT pi.item_id AS "itemId", i.nombre, pi.cantidad, pi.precio_unitario AS "precioUnitario"
         FROM pedido_items pi JOIN items i ON i.id = pi.item_id
        WHERE pi.pedido_id = $1 ORDER BY i.nombre`,
      [id],
    );
    return { ...rows[0], items: lineas.rows };
  }

  async updateEstadoPedido(id: number, estado: EstadoPedido): Promise<Pedido | null> {
    const { rowCount } = await this.pool.query('UPDATE pedidos SET estado = $2 WHERE id = $1', [id, estado]);
    return rowCount ? this.getPedido(id) : null;
  }
}

const RESTAURANTE_SELECT = `
  SELECT r.id, r.nombre, r.fono, r.email, r.foto,
         d.calle, d.numero, d.comuna, d.region
    FROM restaurantes r
    JOIN direcciones d ON d.id = r.direccion_id`;
