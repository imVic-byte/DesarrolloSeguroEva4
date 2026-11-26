export type Rol = 'admin' | 'cliente'

export interface Usuario {
  id: number
  nombre: string
  email: string
  rol: Rol
}

export interface Restaurante {
  id: number
  nombre: string
  fono: string
  email: string | null
  foto: string | null
  calle: string
  numero: string
  comuna: string
  region: string | null
}

export interface Item {
  id: number
  nombre: string
  descripcion: string | null
  tiempo: string | null
  observaciones: string | null
  precio: number
  puntuacion: number
  foto: string | null
  destacado: boolean
}

export interface Menu {
  destacados: Item[]
  cartas: { id: number; nombre: string; categorias: { id: number; nombre: string; items: Item[] }[] }[]
}

export interface Comentario {
  id: number
  usuario: string
  comentario: string
  creado: string
}

export interface Pedido {
  id: number
  restauranteId: number
  total: number
  estado: 'pendiente' | 'confirmado' | 'cancelado'
  creado: string
  items: { itemId: number; nombre: string; cantidad: number; precioUnitario: number }[]
}
