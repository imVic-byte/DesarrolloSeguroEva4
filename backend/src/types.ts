export type Rol = 'admin' | 'cliente';

export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
  activo: boolean;
}

export interface UsuarioConHash extends Usuario {
  passwordHash: string;
}

export interface Restaurante {
  id: number;
  nombre: string;
  fono: string;
  email: string | null;
  foto: string | null;
  calle: string;
  numero: string;
  comuna: string;
  region: string | null;
}

export interface Item {
  id: number;
  nombre: string;
  descripcion: string | null;
  tiempo: string | null;
  observaciones: string | null;
  precio: number;
  puntuacion: number;
  foto: string | null;
  destacado: boolean;
}

export interface Categoria {
  id: number;
  nombre: string;
  items: Item[];
}

export interface Carta {
  id: number;
  nombre: string;
  categorias: Categoria[];
}

export interface Menu {
  destacados: Item[];
  cartas: Carta[];
}

export interface Comentario {
  id: number;
  usuario: string;
  comentario: string;
  creado: string;
}

export type EstadoPedido = 'pendiente' | 'confirmado' | 'cancelado';

export interface LineaPedido {
  itemId: number;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
}

export interface Pedido {
  id: number;
  usuarioId: number;
  restauranteId: number;
  total: number;
  estado: EstadoPedido;
  creado: string;
  items: LineaPedido[];
}

/** Acceso a datos. La API depende de esta interfaz, no de PostgreSQL directamente,
 *  para poder probarla en Jenkins sin base de datos real. */
export interface Repository {
  findUserByEmail(email: string): Promise<UsuarioConHash | null>;
  findUserById(id: number): Promise<Usuario | null>;
  /** Devuelve null si el email ya existe. */
  createUser(data: { nombre: string; email: string; passwordHash: string }): Promise<Usuario | null>;

  listRestaurantes(): Promise<Restaurante[]>;
  getRestaurante(id: number): Promise<Restaurante | null>;
  getMenu(restauranteId: number): Promise<Menu>;

  listComentarios(restauranteId: number): Promise<Comentario[]>;
  createComentario(usuarioId: number, restauranteId: number, comentario: string): Promise<Comentario>;

  /** Items visibles que pertenecen al restaurante indicado (precio desde la BD, nunca del cliente). */
  getItemsDeRestaurante(restauranteId: number, itemIds: number[]): Promise<Item[]>;
  createPedido(
    usuarioId: number,
    restauranteId: number,
    lineas: { itemId: number; cantidad: number; precioUnitario: number }[],
  ): Promise<Pedido>;
  listPedidosDeUsuario(usuarioId: number): Promise<Pedido[]>;
  getPedido(id: number): Promise<Pedido | null>;
  updateEstadoPedido(id: number, estado: EstadoPedido): Promise<Pedido | null>;
}
