import { useCallback, useEffect, useState } from 'react'
import { ApiError, api, tokenStore } from './lib/api'
import { agregar, cantidadTotal, carritoVacio, type Carrito } from './lib/cart'
import { imagenUrl } from './lib/format'
import type { Item, Menu, Pedido, Restaurante, Usuario } from './lib/types'
import { AuthModal } from './components/AuthModal'
import { CartPanel } from './components/CartPanel'
import { Comentarios } from './components/Comentarios'
import { MenuView } from './components/MenuView'
import { MisPedidos } from './components/MisPedidos'
import { Icon } from './components/Icon'

/** Lee ?id= de la URL y solo acepta enteros positivos (antes era el vector de SQLi en PHP). */
function idDesdeUrl(): number {
  const raw = new URLSearchParams(window.location.search).get('id')
  return raw && /^[1-9]\d{0,8}$/.test(raw) ? Number(raw) : 1
}

export default function App() {
  const [restaurantes, setRestaurantes] = useState<Restaurante[]>([])
  const [restauranteId, setRestauranteId] = useState<number>(idDesdeUrl)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [modalAuth, setModalAuth] = useState<'login' | 'registro' | null>(null)
  const [verPedidos, setVerPedidos] = useState(false)
  const [verCarrito, setVerCarrito] = useState(false)
  const [carrito, setCarrito] = useState<Carrito>(carritoVacio)
  const [aviso, setAviso] = useState<string | null>(null)
  const [fotoRota, setFotoRota] = useState<string | null>(null)

  const restaurante = restaurantes.find((r) => r.id === restauranteId) ?? null

  // Restaurar sesion si hay un token valido
  useEffect(() => {
    if (!tokenStore.get()) return
    api.me().then((r) => setUsuario(r.usuario)).catch(() => tokenStore.clear())
  }, [])

  useEffect(() => {
    api.restaurantes()
      .then((r) => {
        setRestaurantes(r.restaurantes)
        // Si el id pedido no existe, volver al primero disponible
        setRestauranteId((id) => (r.restaurantes.some((x) => x.id === id) ? id : r.restaurantes[0]?.id ?? 1))
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'No se pudo cargar la información. Revisa que la API esté en ejecución.'))
  }, [])

  useEffect(() => {
    if (!restaurantes.length) return
    let activo = true
    setCargando(true)
    setError(null)
    api.menu(restauranteId)
      .then((m) => activo && setMenu(m))
      .catch((err) => activo && setError(err instanceof ApiError ? err.message : 'No se pudo cargar la carta.'))
      .finally(() => activo && setCargando(false))
    const url = new URL(window.location.href)
    url.searchParams.set('id', String(restauranteId))
    window.history.replaceState(null, '', url)
    return () => { activo = false }
  }, [restauranteId, restaurantes.length])

  // Titulo de la pestana con el restaurante actual
  useEffect(() => {
    document.title = restaurante ? `${restaurante.nombre} · PNK Security` : 'PNK Security'
  }, [restaurante])

  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 2500)
    return () => clearTimeout(t)
  }, [aviso])

  const onAgregar = useCallback((item: Item) => {
    setCarrito((c) => {
      if (c.restauranteId !== null && c.restauranteId !== restauranteId && c.lineas.length) {
        setAviso('Se vació tu pedido anterior: cada pedido es de un solo restaurante.')
      } else {
        setAviso(`${item.nombre} agregado a tu pedido`)
      }
      return agregar(c, restauranteId, { id: item.id, nombre: item.nombre, precio: item.precio })
    })
  }, [restauranteId])

  function onLogin(token: string, u: Usuario) {
    tokenStore.set(token)
    setUsuario(u)
    setModalAuth(null)
    setAviso(`Hola, ${u.nombre}`)
  }

  function cerrarSesion() {
    tokenStore.clear()
    setUsuario(null)
    setVerPedidos(false)
    setAviso('Sesión cerrada')
  }

  function onPedidoCreado(p: Pedido) {
    setCarrito(carritoVacio)
    setVerCarrito(false)
    setAviso(`Pedido #${p.id} enviado. Puedes verlo en Mis pedidos.`)
  }

  const fotoResto = restaurante ? imagenUrl(restaurante.id, restaurante.foto) : null
  const nItems = cantidadTotal(carrito)

  return (
    <>
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <header className="barra">
        <div className="contenedor barra-contenido">
          <img src="/img/logo-pnk.png" alt="PNK Security" className="logo" width="384" height="124" />
          <nav className="barra-acciones" aria-label="Cuenta">
            {usuario ? (
              <>
                <span className="saludo">Hola, <strong>{usuario.nombre}</strong></span>
                <button className="boton boton-borde" onClick={() => setVerPedidos(true)}>Mis pedidos</button>
                <button className="enlace ocultar-movil" onClick={cerrarSesion}>Cerrar sesión</button>
              </>
            ) : (
              <>
                <button className="enlace ocultar-movil" onClick={() => setModalAuth('registro')}>Crear cuenta</button>
                <button className="boton boton-borde" onClick={() => setModalAuth('login')}>Iniciar sesión</button>
              </>
            )}
            <button
              className="boton boton-primario carrito-boton"
              onClick={() => setVerCarrito(true)}
              aria-label={`Ver pedido, ${nItems} ${nItems === 1 ? 'producto' : 'productos'}`}
            >
              <Icon name="carrito" size={20} />
              <span className="badge cifras" aria-hidden="true">{nItems}</span>
            </button>
          </nav>
        </div>
      </header>

      <main id="contenido" className="contenedor" tabIndex={-1}>
        <section className="resto" aria-busy={!restaurante && !error}>
          <div className="resto-foto-marco">
            {fotoResto && fotoRota !== fotoResto && (
              <img key={fotoResto} src={fotoResto} alt="" className="resto-foto" onError={() => setFotoRota(fotoResto)} />
            )}
            <Icon name="plato" size={40} className="resto-foto-icono" />
          </div>
          <div className="resto-info">
            {restaurante ? (
              <>
                <h1>{restaurante.nombre}</h1>
                <ul className="resto-contacto">
                  <li><Icon name="ubicacion" size={16} /> {restaurante.calle} #{restaurante.numero}, {restaurante.comuna}</li>
                  <li><Icon name="telefono" size={16} /> <a href={`tel:${restaurante.fono.replace(/[^\d+]/g, '')}`}>{restaurante.fono}</a></li>
                  {restaurante.email && (
                    <li><Icon name="correo" size={16} /> <a href={`mailto:${restaurante.email}`}>{restaurante.email}</a></li>
                  )}
                </ul>
              </>
            ) : (
              !error && <h1 className="cargando-texto">Cargando restaurante…</h1>
            )}
          </div>
          {restaurantes.length > 1 && (
            <div className="selector">
              <label htmlFor="selector-restaurante">Cambiar de restaurante</label>
              <select id="selector-restaurante" value={restauranteId} onChange={(e) => setRestauranteId(Number(e.target.value))}>
                {restaurantes.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
              </select>
            </div>
          )}
        </section>

        {error && <p className="alerta alerta-error" role="alert">{error}</p>}
        {cargando && !error && restaurantes.length > 0 && <p className="suave" role="status">Cargando carta…</p>}
        {!cargando && menu && <MenuView key={restauranteId} menu={menu} restauranteId={restauranteId} onAgregar={onAgregar} />}

        {restaurante && <Comentarios restauranteId={restauranteId} usuario={usuario} onPedirLogin={() => setModalAuth('login')} />}

        {usuario && (
          <p className="cerrar-sesion-movil">
            <button className="enlace" onClick={cerrarSesion}>Cerrar sesión</button>
          </p>
        )}
      </main>

      <footer className="pie">
        <div className="contenedor">PNK Security · CI3064 Desarrollo Seguro · INACAP</div>
      </footer>

      {verCarrito && (
        <CartPanel
          carrito={carrito}
          setCarrito={setCarrito}
          restaurante={restaurantes.find((r) => r.id === carrito.restauranteId)?.nombre ?? null}
          logueado={!!usuario}
          onPedirLogin={() => setModalAuth('login')}
          onPedidoCreado={onPedidoCreado}
          onClose={() => setVerCarrito(false)}
        />
      )}
      {modalAuth && <AuthModal modoInicial={modalAuth} onClose={() => setModalAuth(null)} onLogin={onLogin} />}
      {verPedidos && <MisPedidos restaurantes={restaurantes} onClose={() => setVerPedidos(false)} />}
      <div className="aviso-zona" role="status" aria-live="polite">
        {aviso && <div className="aviso">{aviso}</div>}
      </div>
    </>
  )
}
