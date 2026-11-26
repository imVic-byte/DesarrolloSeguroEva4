import { z } from 'zod';

/** Validacion estricta en el servidor. Las validaciones del frontend NO reemplazan estas. */

export const idParam = z.coerce.number().int().positive().max(2147483647);

const email = z.string().trim().toLowerCase().max(255).pipe(z.email({ message: 'Email invalido' }));

export const registerSchema = z
  .object({
    nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(100),
    email,
    // bcrypt solo usa los primeros 72 bytes
    password: z
      .string()
      .min(8, 'La contrasena debe tener al menos 8 caracteres')
      .max(72, 'La contrasena no puede superar 72 caracteres')
      .regex(/[A-Za-z]/, 'La contrasena debe incluir al menos una letra')
      .regex(/[0-9]/, 'La contrasena debe incluir al menos un numero'),
  })
  .strict();

export const loginSchema = z
  .object({
    email,
    password: z.string().min(1).max(72),
  })
  .strict();

export const comentarioSchema = z
  .object({
    comentario: z.string().trim().min(1, 'El comentario no puede estar vacio').max(1000),
  })
  .strict();

export const pedidoSchema = z
  .object({
    restauranteId: idParam,
    items: z
      .array(
        z
          .object({
            itemId: idParam,
            cantidad: z.number().int().min(1).max(50),
          })
          .strict(),
      )
      .min(1, 'El pedido debe tener al menos un item')
      .max(50),
  })
  .strict();

export const estadoPedidoSchema = z
  .object({
    estado: z.enum(['pendiente', 'confirmado', 'cancelado']),
  })
  .strict();
