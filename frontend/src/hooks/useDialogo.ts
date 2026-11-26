import { useEffect, useRef } from 'react'

const ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Pila de dialogos abiertos: solo el de arriba responde al teclado
const pila: object[] = []

/**
 * Comportamiento accesible de dialogo: cierra con Escape, enfoca el primer control,
 * mantiene el foco dentro (Tab / Shift+Tab) y lo devuelve al elemento que lo abrio.
 */
export function useDialogo<T extends HTMLElement>(onClose: () => void) {
  const ref = useRef<T>(null)
  const cerrar = useRef(onClose)
  useEffect(() => {
    cerrar.current = onClose
  })

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null
    const nodo = ref.current
    const primero = nodo?.querySelector<HTMLElement>('[data-autofocus]') ?? nodo?.querySelector<HTMLElement>(ENFOCABLES)
    primero?.focus()
    const id = {}
    pila.push(id)

    function onKey(e: KeyboardEvent) {
      if (pila[pila.length - 1] !== id) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        cerrar.current()
        return
      }
      if (e.key !== 'Tab' || !nodo) return
      const lista = [...nodo.querySelectorAll<HTMLElement>(ENFOCABLES)].filter((el) => el.offsetParent !== null)
      if (!lista.length) return
      const [inicio, fin] = [lista[0], lista[lista.length - 1]]
      if (e.shiftKey && document.activeElement === inicio) {
        e.preventDefault()
        fin.focus()
      } else if (!e.shiftKey && document.activeElement === fin) {
        e.preventDefault()
        inicio.focus()
      }
    }

    document.addEventListener('keydown', onKey)
    document.body.classList.add('sin-scroll')
    return () => {
      document.removeEventListener('keydown', onKey)
      pila.splice(pila.indexOf(id), 1)
      if (!pila.length) document.body.classList.remove('sin-scroll')
      anterior?.focus?.()
    }
  }, [])

  return ref
}
