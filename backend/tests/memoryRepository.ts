import bcrypt from 'bcryptjs';
import type {
  Comentario, EstadoPedido, Item, Menu, Pedido, Repository, Restaurante, Usuario, UsuarioConHash,
} from '../src/types.js';

/** Repositorio en memoria para probar la API sin PostgreSQL (asi corre en Jenkins). */
export class MemoryRepository implements Repository {
  usuarios: UsuarioConHash[] = [];
  comentarios: (Comentario & { restauranteId: number })[] = [];
  pedidos: Pedido[] = [];
  restaurantes: Restaurante[] = [
    { id: 1, nombre: 'Resto Uno', fono: '111', email: 'uno@correo.cl', foto: null, calle: 'A', numero: '1', comuna: 'La Serena', region: null },
    { id: 2, nombre: 'Resto Dos', fono: '222', email: null, foto: null, calle: 'B', numero: '2', comuna: 'Ovalle', region: null },
  ];
  // item 1 y 2 pertenecen al restaurante 1; item 3 al restaurante 2
  items: (Item & { restauranteId: number })[] = [
    { id: 1, nombre: 'Ensalada', descripcion: null, tiempo: null, observaciones: null, precio: 3500, puntuacion: 4, foto: null, destacado: true, restauranteId: 1 },
    { id: 2, nombre: 'Lomo', descripcion: null, tiempo: null, observaciones: null, precio: 12500, puntuacion: 5, foto: null, destacado: false, restauranteId: 1 },
    { id: 3, nombre: 'Pisco Sour', descripcion: null, tiempo: null, observaciones: null, precio: 3000, puntuacion: 3, foto: null, destacado: false, restauranteId: 2 },
  ];

  async addUser(nombre: string, email: string, password: string, rol: 'admin' | 'cliente' = 'cliente') {
    const u: UsuarioConHash = { id: this.usuarios.length + 1, nombre, email, rol, activo: true, passwordHash: await bcrypt.hash(password, 4) };
    this.usuarios.push(u);
    return u;
  }

  private sinHash(u: UsuarioConHash): Usuario {
    const { passwordHash: _h, ...rest } = u;
    return rest;
  }

  async findUserByEmail(email: string) {
    return this.usuarios.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
  }
  async findUserById(id: number) {
    const u = this.usuarios.find((x) => x.id === id);
    return u ? this.sinHash(u) : null;
  }
  async createUser(data: { nombre: string; email: string; passwordHash: string }) {
    if (await this.findUserByEmail(data.email)) return null;
    const u: UsuarioConHash = { id: this.usuarios.length + 1, rol: 'cliente', activo: true, ...data };
    this.usuarios.push(u);
    return this.sinHash(u);
  }
  async listRestaurantes() { return this.restaurantes; }
  async getRestaurante(id: number) { return this.restaurantes.find((r) => r.id === id) ?? null; }
  async getMenu(restauranteId: number): Promise<Menu> {
    const items = this.items.filter((i) => i.restauranteId === restauranteId);
    return { destacados: items.filter((i) => i.destacado), cartas: [{ id: 1, nombre: 'Carta', categorias: [{ id: 1, nombre: 'Todo', items }] }] };
  }
  async listComentarios(restauranteId: number) {
    return this.comentarios.filter((c) => c.restauranteId === restauranteId);
  }
  async createComentario(usuarioId: number, restauranteId: number, comentario: string) {
    const c = { id: this.comentarios.length + 1, usuario: (await this.findUserById(usuarioId))!.nombre, comentario, creado: new Date().toISOString(), restauranteId };
    this.comentarios.push(c);
    return c;
  }
  async getItemsDeRestaurante(restauranteId: number, itemIds: number[]) {
    return this.items.filter((i) => i.restauranteId === restauranteId && itemIds.includes(i.id));
  }
  async createPedido(usuarioId: number, restauranteId: number, lineas: { itemId: number; cantidad: number; precioUnitario: number }[]) {
    const p: Pedido = {
      id: this.pedidos.length + 1, usuarioId, restauranteId, estado: 'pendiente', creado: new Date().toISOString(),
      total: lineas.reduce((s, l) => s + l.cantidad * l.precioUnitario, 0),
      items: lineas.map((l) => ({ ...l, nombre: this.items.find((i) => i.id === l.itemId)!.nombre })),
    };
    this.pedidos.push(p);
    return p;
  }
  async listPedidosDeUsuario(usuarioId: number) { return this.pedidos.filter((p) => p.usuarioId === usuarioId); }
  async getPedido(id: number) { return this.pedidos.find((p) => p.id === id) ?? null; }
  async updateEstadoPedido(id: number, estado: EstadoPedido) {
    const p = await this.getPedido(id);
    if (p) p.estado = estado;
    return p;
  }
}
