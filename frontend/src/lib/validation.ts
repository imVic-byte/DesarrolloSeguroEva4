/**
 * Validaciones del lado del cliente para dar feedback inmediato.
 * IMPORTANTE: son solo de usabilidad. El backend vuelve a validar todo (zod).
 * Las reglas son las mismas que en backend/src/schemas.ts.
 */
export type Errores<T extends string> = Partial<Record<T, string>>

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function validarEmail(email: string): string | undefined {
  const e = email.trim()
  if (!e) return 'Ingresa tu email'
  if (e.length > 255 || !EMAIL_RE.test(e)) return 'Ingresa un email válido, por ejemplo nombre@correo.cl'
  return undefined
}

export function validarPassword(password: string): string | undefined {
  if (password.length < 8) return 'La contraseña debe tener al menos 8 caracteres'
  if (password.length > 72) return 'La contraseña no puede superar 72 caracteres'
  if (!/[A-Za-z]/.test(password)) return 'La contraseña debe incluir al menos una letra'
  if (!/[0-9]/.test(password)) return 'La contraseña debe incluir al menos un número'
  return undefined
}

export function validarRegistro(d: { nombre: string; email: string; password: string }): Errores<'nombre' | 'email' | 'password'> {
  const errores: Errores<'nombre' | 'email' | 'password'> = {}
  const nombre = d.nombre.trim()
  if (nombre.length < 2) errores.nombre = 'El nombre debe tener al menos 2 caracteres'
  else if (nombre.length > 100) errores.nombre = 'El nombre no puede superar 100 caracteres'
  const email = validarEmail(d.email)
  if (email) errores.email = email
  const password = validarPassword(d.password)
  if (password) errores.password = password
  return errores
}

export function validarLogin(d: { email: string; password: string }): Errores<'email' | 'password'> {
  const errores: Errores<'email' | 'password'> = {}
  const email = validarEmail(d.email)
  if (email) errores.email = email
  if (!d.password) errores.password = 'Ingresa tu contraseña'
  return errores
}

export function validarComentario(texto: string): string | undefined {
  const t = texto.trim()
  if (!t) return 'Escribe tu comentario antes de publicar'
  if (t.length > 1000) return 'El comentario no puede superar 1000 caracteres'
  return undefined
}
