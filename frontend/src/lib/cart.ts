import type { Item } from './types'

export interface LineaCarrito {
  item: Pick<Item, 'id' | 'nombre' | 'precio'>
  cantidad: number
}

export interface Carrito {
  restauranteId: number | null
  lineas: LineaCarrito[]
}

export const MAX_POR_ITEM = 50

export const carritoVacio: Carrito = { restauranteId: null, lineas: [] }

/** Agrega un item. Si es de otro restaurante, el carrito se reinicia (un pedido = un restaurante). */
export function agregar(c: Carrito, restauranteId: number, item: LineaCarrito['item']): Carrito {
  const base = c.restauranteId === restauranteId ? c : { restauranteId, lineas: [] }
  const existente = base.lineas.find((l) => l.item.id === item.id)
  if (existente) {
    return {
      ...base,
      lineas: base.lineas.map((l) =>
        l.item.id === item.id ? { ...l, cantidad: Math.min(l.cantidad + 1, MAX_POR_ITEM) } : l,
      ),
    }
  }
  return { ...base, lineas: [...base.lineas, { item, cantidad: 1 }] }
}

export function cambiarCantidad(c: Carrito, itemId: number, cantidad: number): Carrito {
  if (cantidad <= 0) return quitar(c, itemId)
  const cant = Math.min(Math.floor(cantidad), MAX_POR_ITEM)
  return { ...c, lineas: c.lineas.map((l) => (l.item.id === itemId ? { ...l, cantidad: cant } : l)) }
}

export function quitar(c: Carrito, itemId: number): Carrito {
  const lineas = c.lineas.filter((l) => l.item.id !== itemId)
  return lineas.length ? { ...c, lineas } : carritoVacio
}

/** Total referencial; el total real lo calcula el servidor con precios de la BD. */
export function total(c: Carrito): number {
  return c.lineas.reduce((s, l) => s + l.item.precio * l.cantidad, 0)
}

export function cantidadTotal(c: Carrito): number {
  return c.lineas.reduce((s, l) => s + l.cantidad, 0)
}

/** Cuerpo que se envia a POST /api/pedidos: solo ids y cantidades, nunca precios. */
export function aPedido(c: Carrito): { restauranteId: number; items: { itemId: number; cantidad: number }[] } {
  if (c.restauranteId === null || c.lineas.length === 0) throw new Error('Carrito vacio')
  return {
    restauranteId: c.restauranteId,
    items: c.lineas.map((l) => ({ itemId: l.item.id, cantidad: l.cantidad })),
  }
}
