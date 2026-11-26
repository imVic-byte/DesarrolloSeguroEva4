import { useEffect, useState } from 'react'
import { ApiError, api } from '../lib/api'
import { formatCLP, formatFecha } from '../lib/format'
import type { Pedido, Restaurante } from '../lib/types'
import { useDialogo } from '../hooks/useDialogo'
import { Icon } from './Icon'

interface Props {
  restaurantes: Restaurante[]
  onClose: () => void
}

const ESTADOS: Record<Pedido['estado'], string> = {
  pendiente: 'Pendiente',
  confirmado: 'Confirmado',
  cancelado: 'Cancelado',
}

export function MisPedidos({ restaurantes, onClose }: Props) {
  const ref = useDialogo<HTMLDivElement>(onClose)
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.misPedidos()
      .then((r) => setPedidos(r.pedidos))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'No se pudieron cargar los pedidos.'))
  }, [])

  const nombreResto = (id: number) => restaurantes.find((r) => r.id === id)?.nombre ?? `Restaurante ${id}`

  return (
    <div className="modal-fondo" onMouseDown={onClose}>
      <div ref={ref} className="modal modal-ancho" role="dialog" aria-modal="true" aria-labelledby="pedidos-titulo" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-cabecera">
          <h2 id="pedidos-titulo">Mis pedidos</h2>
          <button className="boton-icono" onClick={onClose} aria-label="Cerrar">
            <Icon name="cerrar" size={20} />
          </button>
        </div>
        {error && <p className="alerta alerta-error" role="alert">{error}</p>}
        {!pedidos && !error && <p className="suave">Cargando pedidos…</p>}
        {pedidos?.length === 0 && <p className="vacio">Aún no tienes pedidos. Cuando confirmes uno, aparecerá aquí.</p>}
        {pedidos?.map((p) => (
          <div key={p.id} className="pedido">
            <div className="pedido-cabecera">
              <h3>Pedido #{p.id} · {nombreResto(p.restauranteId)}</h3>
              <span className={`estado estado-${p.estado}`}>{ESTADOS[p.estado]}</span>
            </div>
            <p className="suave"><time dateTime={p.creado}>{formatFecha(p.creado)}</time></p>
            <ul className="pedido-lineas">
              {p.items.map((l) => (
                <li key={l.itemId}>
                  <span><span className="cifras">{l.cantidad} ×</span> {l.nombre}</span>
                  <span className="cifras">{formatCLP(l.precioUnitario * l.cantidad)}</span>
                </li>
              ))}
            </ul>
            <p className="total">Total <strong>{formatCLP(p.total)}</strong></p>
          </div>
        ))}
      </div>
    </div>
  )
}
