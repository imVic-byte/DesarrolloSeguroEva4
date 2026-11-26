import type { Comentario, Menu, Pedido, Restaurante, Usuario } from './types'

const API_URL: string = import.meta.env.VITE_API_URL || '/api'
const TOKEN_KEY = 'pnk_token'

/** Error de la API con un mensaje comprensible para mostrar al usuario. */
export class ApiError extends Error {
  readonly status: number
  readonly detalles: { campo: string; mensaje: string }[]
  constructor(status: number, message: string, detalles: { campo: string; mensaje: string }[] = []) {
    super(message)
    this.status = status
    this.detalles = detalles
  }
}

// El token se guarda en sessionStorage: se borra al cerrar la pestana y expira en 1 h en el servidor.
export const tokenStore = {
  get: (): string | null => {
    try { return sessionStorage.getItem(TOKEN_KEY) } catch { return null }
  },
  set: (t: string) => {
    try { sessionStorage.setItem(TOKEN_KEY, t) } catch { /* modo privado */ }
  },
  clear: () => {
    try { sessionStorage.removeItem(TOKEN_KEY) } catch { /* modo privado */ }
  },
}

export function mensajeDeEstado(status: number): string {
  switch (status) {
    case 400: return 'Los datos enviados no son válidos.'
    case 401: return 'Debes iniciar sesión para realizar esta acción.'
    case 403: return 'No tienes permisos para realizar esta acción.'
    case 404: return 'No encontramos lo que buscas.'
    case 409: return 'El registro ya existe.'
    case 429: return 'Demasiados intentos. Espera unos minutos.'
    default: return 'Ocurrió un error inesperado. Intenta nuevamente.'
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body) headers.set('Content-Type', 'application/json')
  const token = tokenStore.get()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers })
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor. Revisa que la API esté en ejecución.')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401) tokenStore.clear()
    const msg = typeof data?.error === 'string' ? data.error : mensajeDeEstado(res.status)
    throw new ApiError(res.status, msg, Array.isArray(data?.detalles) ? data.detalles : [])
  }
  return data as T
}

const json = (body: unknown) => JSON.stringify(body)

export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; usuario: Usuario }>('/auth/login', { method: 'POST', body: json({ email, password }) }),
  register: (nombre: string, email: string, password: string) =>
    request<{ usuario: Usuario }>('/auth/register', { method: 'POST', body: json({ nombre, email, password }) }),
  me: () => request<{ usuario: Usuario }>('/auth/me'),

  restaurantes: () => request<{ restaurantes: Restaurante[] }>('/restaurantes'),
  menu: (id: number) => request<Menu>(`/restaurantes/${id}/menu`),
  comentarios: (id: number) => request<{ comentarios: Comentario[] }>(`/restaurantes/${id}/comentarios`),
  comentar: (id: number, comentario: string) =>
    request<{ comentario: Comentario }>(`/restaurantes/${id}/comentarios`, { method: 'POST', body: json({ comentario }) }),

  crearPedido: (body: { restauranteId: number; items: { itemId: number; cantidad: number }[] }) =>
    request<{ pedido: Pedido }>('/pedidos', { method: 'POST', body: json(body) }),
  misPedidos: () => request<{ pedidos: Pedido[] }>('/pedidos'),
}
