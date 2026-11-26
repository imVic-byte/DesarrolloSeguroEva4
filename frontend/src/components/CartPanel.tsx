import { useState } from 'react'
import { ApiError, api } from '../lib/api'
import { aPedido, cambiarCantidad, cantidadTotal, MAX_POR_ITEM, quitar, total, type Carrito } from '../lib/cart'
import { formatCLP } from '../lib/format'
import type { Pedido } from '../lib/types'
import { useDialogo } from '../hooks/useDialogo'
import { Icon } from './Icon'

interface Props {
  carrito: Carrito
  setCarrito: (c: Carrito) => void
  restaurante: string | null
  logueado: boolean
  onPedirLogin: () => void
  onPedidoCreado: (p: Pedido) => void
  onClose: () => void
}

export function CartPanel({ carrito, setCarrito, restaurante, logueado, onPedirLogin, onPedidoCreado, onClose }: Props) {
  const ref = useDialogo<HTMLElement>(onClose)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function confirmar() {
    if (!logueado) return onPedirLogin()
    setEnviando(true)
    setError(null)
    try {
      const { pedido } = await api.crearPedido(aPedido(carrito))
      onPedidoCreado(pedido)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo enviar el pedido. Intenta nuevamente.')
    } finally {
      setEnviando(false)
    }
  }

  const n = cantidadTotal(carrito)

  return (
    <div className="panel-fondo" onMouseDown={onClose}>
      <aside ref={ref} className="panel" role="dialog" aria-modal="true" aria-labelledby="carrito-titulo" onMouseDown={(e) => e.stopPropagation()}>
        <div className="panel-cabecera">
          <div>
            <h2 id="carrito-titulo">Tu pedido</h2>
            {restaurante && n > 0 && <p className="suave">{restaurante} · {n} {n === 1 ? 'producto' : 'productos'}</p>}
          </div>
          <button className="boton-icono" onClick={onClose} aria-label="Cerrar pedido">
            <Icon name="cerrar" size={20} />
          </button>
        </div>

        {carrito.lineas.length === 0 ? (
          <div className="panel-vacio">
            <Icon name="bolsa" size={36} />
            <p>Tu pedido está vacío.</p>
            <p className="suave">Agrega productos desde la carta.</p>
            <button className="boton" onClick={onClose}>Ver la carta</button>
          </div>
        ) : (
          <>
            <ul className="lineas">
              {carrito.lineas.map((l) => (
                <li key={l.item.id}>
                  <span className="linea-nombre">{l.item.nombre}</span>
                  <span className="linea-precio">{formatCLP(l.item.precio * l.cantidad)}</span>
                  <span className="contador" role="group" aria-label={`Cantidad de ${l.item.nombre}`}>
                    <button aria-label={`Quitar uno de ${l.item.nombre}`} onClick={() => setCarrito(cambiarCantidad(carrito, l.item.id, l.cantidad - 1))}>
                      <Icon name="menos" size={16} />
                    </button>
                    <span aria-live="polite">{l.cantidad}</span>
                    <button
                      aria-label={`Agregar uno de ${l.item.nombre}`}
                      disabled={l.cantidad >= MAX_POR_ITEM}
                      onClick={() => setCarrito(cambiarCantidad(carrito, l.item.id, l.cantidad + 1))}
                    >
                      <Icon name="mas" size={16} />
                    </button>
                  </span>
                  <button className="enlace linea-quitar" onClick={() => setCarrito(quitar(carrito, l.item.id))}>
                    Eliminar
                  </button>
                </li>
              ))}
            </ul>
            <div className="panel-pie">
              <p className="total">Total <strong>{formatCLP(total(carrito))}</strong></p>
              {error && <p className="alerta alerta-error" role="alert">{error}</p>}
              <button className="boton boton-primario boton-bloque" onClick={confirmar} disabled={enviando} aria-busy={enviando}>
                {enviando ? 'Enviando pedido…' : logueado ? 'Confirmar pedido' : 'Inicia sesión para pedir'}
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
