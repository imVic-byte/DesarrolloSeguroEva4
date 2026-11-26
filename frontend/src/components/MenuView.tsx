import { useRef, useState, type KeyboardEvent } from 'react'
import type { Item, Menu } from '../lib/types'
import { ItemCard } from './ItemCard'

interface Props {
  menu: Menu
  restauranteId: number
  onAgregar: (item: Item) => void
}

export function MenuView({ menu, restauranteId, onAgregar }: Props) {
  const [cartaId, setCartaId] = useState<number | null>(null)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const indice = Math.max(0, menu.cartas.findIndex((c) => c.id === cartaId))
  const carta = menu.cartas[indice]

  if (!carta) return <p className="vacio">Este restaurante aún no publica su carta.</p>

  // Navegacion con flechas entre pestanas (patron WAI-ARIA Tabs)
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const total = menu.cartas.length
    let destino: number | null = null
    if (e.key === 'ArrowRight') destino = (indice + 1) % total
    if (e.key === 'ArrowLeft') destino = (indice - 1 + total) % total
    if (e.key === 'Home') destino = 0
    if (e.key === 'End') destino = total - 1
    if (destino === null) return
    e.preventDefault()
    setCartaId(menu.cartas[destino].id)
    tabs.current[destino]?.focus()
  }

  return (
    <>
      {menu.destacados.length > 0 && (
        <section aria-labelledby="titulo-destacados">
          <h2 id="titulo-destacados" className="titulo-seccion">Destacados</h2>
          <div className="grilla">
            {menu.destacados.map((i) => <ItemCard key={i.id} item={i} restauranteId={restauranteId} onAgregar={onAgregar} />)}
          </div>
        </section>
      )}

      <section aria-labelledby="titulo-carta">
        <h2 id="titulo-carta" className="titulo-seccion">Nuestra carta</h2>
        <div className="pestanas" role="tablist" aria-label="Cartas" onKeyDown={onKeyDown}>
          {menu.cartas.map((c, i) => (
            <button
              key={c.id}
              ref={(el) => { tabs.current[i] = el }}
              id={`tab-carta-${c.id}`}
              role="tab"
              aria-selected={i === indice}
              aria-controls="panel-carta"
              tabIndex={i === indice ? 0 : -1}
              className="pestana"
              onClick={() => setCartaId(c.id)}
            >
              {c.nombre}
            </button>
          ))}
        </div>
        <div id="panel-carta" role="tabpanel" aria-labelledby={`tab-carta-${carta.id}`}>
          {carta.categorias.map((cat) => (
            <div key={cat.id} className="categoria">
              <h3 className="categoria-titulo">{cat.nombre}</h3>
              <div className="grilla">
                {cat.items.map((i) => <ItemCard key={i.id} item={i} restauranteId={restauranteId} onAgregar={onAgregar} />)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
