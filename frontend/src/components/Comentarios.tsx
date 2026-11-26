import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, api } from '../lib/api'
import { formatFecha } from '../lib/format'
import type { Comentario, Usuario } from '../lib/types'
import { validarComentario } from '../lib/validation'

interface Props {
  restauranteId: number
  usuario: Usuario | null
  onPedirLogin: () => void
}

export function Comentarios({ restauranteId, usuario, onPedirLogin }: Props) {
  const [lista, setLista] = useState<Comentario[]>([])
  const [cargando, setCargando] = useState(true)
  const [texto, setTexto] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    let activo = true
    setCargando(true)
    api.comentarios(restauranteId)
      .then((r) => activo && setLista(r.comentarios))
      .catch(() => activo && setLista([]))
      .finally(() => activo && setCargando(false))
    return () => { activo = false }
  }, [restauranteId])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const v = validarComentario(texto)
    if (v) return setError(v)
    setEnviando(true)
    setError(null)
    try {
      const { comentario } = await api.comentar(restauranteId, texto.trim())
      setLista((l) => [comentario, ...l])
      setTexto('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo publicar el comentario. Intenta nuevamente.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section aria-labelledby="titulo-comentarios">
      <h2 id="titulo-comentarios" className="titulo-seccion">Comentarios</h2>
      {usuario ? (
        <form className="form-comentario" onSubmit={enviar} noValidate>
          <label htmlFor="comentario-texto">
            Comentando como <strong>{usuario.nombre}</strong>
          </label>
          <textarea
            id="comentario-texto"
            value={texto}
            onChange={(e) => { setTexto(e.target.value); if (error) setError(null) }}
            maxLength={1000}
            rows={3}
            placeholder="¿Qué te pareció?"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'comentario-error' : 'comentario-contador'}
          />
          {error && <p id="comentario-error" className="campo-error" role="alert">{error}</p>}
          <div className="form-comentario-pie">
            <span id="comentario-contador" className="suave cifras">{texto.length}/1000</span>
            <button className="boton" type="submit" disabled={enviando} aria-busy={enviando}>{enviando ? 'Publicando…' : 'Publicar'}</button>
          </div>
        </form>
      ) : (
        <p className="suave">
          <button className="enlace" onClick={onPedirLogin}>Inicia sesión</button> para dejar un comentario.
        </p>
      )}
      {cargando ? (
        <p className="suave">Cargando comentarios…</p>
      ) : lista.length === 0 ? (
        <p className="vacio">Aún no hay comentarios. ¡Sé el primero en opinar!</p>
      ) : (
        <ul className="comentarios">
          {lista.map((c) => (
            <li key={c.id}>
              <div className="comentario-cabecera">
                <strong>{c.usuario}</strong>
                <time className="suave" dateTime={c.creado}>{formatFecha(c.creado)}</time>
              </div>
              <p>{c.comentario}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
