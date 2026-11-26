import { useState } from 'react'
import { formatCLP, imagenUrl } from '../lib/format'
import type { Item } from '../lib/types'
import { Estrellas, Icon } from './Icon'

interface Props {
  item: Item
  restauranteId: number
  onAgregar: (item: Item) => void
}

export function ItemCard({ item, restauranteId, onAgregar }: Props) {
  const img = imagenUrl(restauranteId, item.foto)
  const [rota, setRota] = useState(false)
  return (
    <article className="item">
      <div className="item-media">
        {img && !rota ? (
          <img src={img} alt="" loading="lazy" decoding="async" onError={() => setRota(true)} />
        ) : (
          <div className="item-sin-foto" aria-hidden="true"><Icon name="plato" size={40} /></div>
        )}
      </div>
      <div className="item-cuerpo">
        <div className="item-cabecera">
          {/* React escapa el texto automaticamente: no se usa dangerouslySetInnerHTML (evita XSS) */}
          <h4>{item.nombre}</h4>
          <span className="precio">{formatCLP(item.precio)}</span>
        </div>
        {item.descripcion && <p>{item.descripcion}</p>}
        {item.observaciones && <p className="suave">{item.observaciones}</p>}
        <div className="item-pie">
          <span className="item-meta">
            {item.tiempo && (
              <span className="meta"><Icon name="reloj" size={15} /> {item.tiempo}</span>
            )}
            <Estrellas valor={item.puntuacion} />
          </span>
          <button className="boton boton-chico" onClick={() => onAgregar(item)} aria-label={`Agregar ${item.nombre} al pedido`}>
            <Icon name="mas" size={16} /> Agregar
          </button>
        </div>
      </div>
    </article>
  )
}
