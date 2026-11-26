import { useState, type FormEvent } from 'react'
import { ApiError, api } from '../lib/api'
import type { Usuario } from '../lib/types'
import { validarLogin, validarRegistro, type Errores } from '../lib/validation'
import { useDialogo } from '../hooks/useDialogo'
import { Icon } from './Icon'

type Modo = 'login' | 'registro'
type Campo = 'nombre' | 'email' | 'password'

interface Props {
  modoInicial: Modo
  onClose: () => void
  onLogin: (token: string, usuario: Usuario) => void
}

export function AuthModal({ modoInicial, onClose, onLogin }: Props) {
  const ref = useDialogo<HTMLDivElement>(onClose)
  const [modo, setModo] = useState<Modo>(modoInicial)
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errores, setErrores] = useState<Errores<Campo>>({})
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [exito, setExito] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  function cambiarModo(m: Modo) {
    setModo(m)
    setErrores({})
    setErrorGeneral(null)
    setExito(null)
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErrorGeneral(null)
    setExito(null)
    const v = modo === 'login' ? validarLogin({ email, password }) : validarRegistro({ nombre, email, password })
    setErrores(v)
    if (Object.keys(v).length) return

    setEnviando(true)
    try {
      if (modo === 'registro') {
        await api.register(nombre.trim(), email.trim(), password)
        cambiarModo('login')
        setExito('Cuenta creada. Ahora inicia sesión con tu email y contraseña.')
        setPassword('')
      } else {
        const { token, usuario } = await api.login(email.trim(), password)
        onLogin(token, usuario)
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorGeneral(err.message)
        const porCampo: Errores<Campo> = {}
        for (const d of err.detalles) {
          if (d.campo === 'nombre' || d.campo === 'email' || d.campo === 'password') porCampo[d.campo] = d.mensaje
        }
        setErrores(porCampo)
      } else {
        setErrorGeneral('Ocurrió un error inesperado. Intenta nuevamente.')
      }
    } finally {
      setEnviando(false)
    }
  }

  const campo = (id: Campo) => ({
    id: `auth-${id}`,
    'aria-invalid': errores[id] ? true : undefined,
    'aria-describedby': errores[id] ? `auth-${id}-error` : id === 'password' && modo === 'registro' ? 'auth-password-ayuda' : undefined,
  })

  return (
    <div className="modal-fondo" onMouseDown={onClose}>
      <div ref={ref} className="modal" role="dialog" aria-modal="true" aria-labelledby="auth-titulo" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-cabecera">
          <h2 id="auth-titulo">{modo === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}</h2>
          <button className="boton-icono" onClick={onClose} aria-label="Cerrar">
            <Icon name="cerrar" size={20} />
          </button>
        </div>

        {exito && <p className="alerta alerta-ok" role="status">{exito}</p>}
        {errorGeneral && <p className="alerta alerta-error" role="alert">{errorGeneral}</p>}

        <form onSubmit={enviar} noValidate>
          {modo === 'registro' && (
            <div className="campo">
              <label htmlFor="auth-nombre">Nombre</label>
              <input {...campo('nombre')} data-autofocus value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={100} autoComplete="name" />
              {errores.nombre && <span id="auth-nombre-error" className="campo-error">{errores.nombre}</span>}
            </div>
          )}
          <div className="campo">
            <label htmlFor="auth-email">Email</label>
            <input
              {...campo('email')}
              data-autofocus={modo === 'login' ? true : undefined}
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={255}
              autoComplete="email"
              placeholder="tu@correo.cl"
            />
            {errores.email && <span id="auth-email-error" className="campo-error">{errores.email}</span>}
          </div>
          <div className="campo">
            <label htmlFor="auth-password">Contraseña</label>
            <input
              {...campo('password')}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              maxLength={72}
              autoComplete={modo === 'login' ? 'current-password' : 'new-password'}
            />
            {errores.password ? (
              <span id="auth-password-error" className="campo-error">{errores.password}</span>
            ) : (
              modo === 'registro' && <span id="auth-password-ayuda" className="campo-ayuda">Mínimo 8 caracteres, con letras y números.</span>
            )}
          </div>
          <button className="boton boton-primario boton-bloque" type="submit" disabled={enviando} aria-busy={enviando}>
            {enviando ? (modo === 'login' ? 'Ingresando…' : 'Creando cuenta…') : modo === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
          </button>
        </form>

        <p className="modal-pie">
          {modo === 'login' ? (
            <>¿No tienes cuenta? <button className="enlace" onClick={() => cambiarModo('registro')}>Regístrate</button></>
          ) : (
            <>¿Ya tienes cuenta? <button className="enlace" onClick={() => cambiarModo('login')}>Inicia sesión</button></>
          )}
        </p>
      </div>
    </div>
  )
}
