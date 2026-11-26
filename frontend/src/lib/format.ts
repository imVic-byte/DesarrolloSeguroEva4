/** Formato de moneda chilena: 12500 -> "$ 12.500" (reemplaza moneda_chilena() de PHP). */
export function formatCLP(valor: number): string {
  if (!Number.isFinite(valor)) return '$ 0'
  const entero = Math.round(valor)
  const signo = entero < 0 ? '-' : ''
  const conPuntos = Math.abs(entero)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${signo}$ ${conPuntos}`
}

/** Ruta publica de una imagen del restaurante. Solo acepta nombres de archivo simples
 *  (evita rutas como ../../ o URLs externas que vengan desde la BD). */
export function imagenUrl(restauranteId: number, foto: string | null | undefined): string | null {
  if (!foto || !/^[\w.-]+\.(jpe?g|png|gif|webp)$/i.test(foto)) return null
  return `/imagenes/cod${restauranteId}/${foto}`
}

export function formatFecha(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' })
}
