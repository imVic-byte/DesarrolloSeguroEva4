import { describe, expect, it } from 'vitest'
import { formatCLP, imagenUrl } from '../src/lib/format'
import { validarComentario, validarLogin, validarPassword, validarRegistro } from '../src/lib/validation'
import { aPedido, agregar, cambiarCantidad, carritoVacio, MAX_POR_ITEM, quitar, total } from '../src/lib/cart'

describe('formatCLP', () => {
  it('formatea pesos chilenos con separador de miles', () => {
    expect(formatCLP(0)).toBe('$ 0')
    expect(formatCLP(990)).toBe('$ 990')
    expect(formatCLP(3500)).toBe('$ 3.500')
    expect(formatCLP(12500)).toBe('$ 12.500')
    expect(formatCLP(1234567)).toBe('$ 1.234.567')
  })
  it('tolera valores no numericos', () => {
    expect(formatCLP(Number.NaN)).toBe('$ 0')
  })
})

describe('imagenUrl', () => {
  it('construye la ruta de la imagen del restaurante', () => {
    expect(imagenUrl(1, 'item1.jpg')).toBe('/imagenes/cod1/item1.jpg')
  })
  it('rechaza rutas peligrosas o externas', () => {
    expect(imagenUrl(1, '../../etc/passwd')).toBeNull()
    expect(imagenUrl(1, 'https://evil.example/x.png')).toBeNull()
    expect(imagenUrl(1, 'javascript:alert(1)')).toBeNull()
    expect(imagenUrl(1, null)).toBeNull()
  })
})

describe('validaciones de formularios', () => {
  it('registro valido no tiene errores', () => {
    expect(validarRegistro({ nombre: 'Jose', email: 'jose@gmail.com', password: 'Clave12345' })).toEqual({})
  })
  it('detecta nombre, email y contrasena invalidos', () => {
    const e = validarRegistro({ nombre: 'J', email: 'jose', password: '1234' })
    expect(Object.keys(e).sort()).toEqual(['email', 'nombre', 'password'])
  })
  it('exige letras y numeros en la contrasena', () => {
    expect(validarPassword('solamenteletras')).toBeDefined()
    expect(validarPassword('12345678')).toBeDefined()
    expect(validarPassword('x'.repeat(70) + '12')).toBeUndefined()
    expect(validarPassword('x'.repeat(73) + '1')).toBeDefined()
  })
  it('login exige email valido y contrasena', () => {
    expect(validarLogin({ email: "' OR 1=1 --", password: '' })).toHaveProperty('email')
    expect(validarLogin({ email: 'a@b.cl', password: '' })).toHaveProperty('password')
  })
  it('comentario vacio o muy largo es invalido', () => {
    expect(validarComentario('   ')).toBeDefined()
    expect(validarComentario('x'.repeat(1001))).toBeDefined()
    expect(validarComentario('Muy rico')).toBeUndefined()
  })
})

describe('carrito', () => {
  const ensalada = { id: 1, nombre: 'Ensalada', precio: 3500 }
  const lomo = { id: 2, nombre: 'Lomo', precio: 12500 }

  it('agrega items y suma cantidades', () => {
    let c = agregar(carritoVacio, 1, ensalada)
    c = agregar(c, 1, ensalada)
    c = agregar(c, 1, lomo)
    expect(c.lineas).toHaveLength(2)
    expect(total(c)).toBe(2 * 3500 + 12500)
  })

  it('un item de otro restaurante reinicia el carrito', () => {
    let c = agregar(carritoVacio, 1, ensalada)
    c = agregar(c, 2, lomo)
    expect(c.restauranteId).toBe(2)
    expect(c.lineas.map((l) => l.item.id)).toEqual([2])
  })

  it('limita la cantidad por item y elimina con cantidad 0', () => {
    let c = agregar(carritoVacio, 1, ensalada)
    c = cambiarCantidad(c, 1, 999)
    expect(c.lineas[0].cantidad).toBe(MAX_POR_ITEM)
    c = cambiarCantidad(c, 1, 0)
    expect(c).toEqual(carritoVacio)
  })

  it('el pedido enviado al backend NO incluye precios', () => {
    const c = agregar(agregar(carritoVacio, 1, ensalada), 1, lomo)
    const body = aPedido(c)
    expect(body).toEqual({ restauranteId: 1, items: [{ itemId: 1, cantidad: 1 }, { itemId: 2, cantidad: 1 }] })
    expect(JSON.stringify(body)).not.toContain('precio')
  })

  it('no permite enviar un carrito vacio', () => {
    expect(() => aPedido(carritoVacio)).toThrow()
    expect(quitar(agregar(carritoVacio, 1, ensalada), 1)).toEqual(carritoVacio)
  })
})
