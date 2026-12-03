import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { MemoryRepository } from './memoryRepository.js';

const config = loadConfig({
  NODE_ENV: 'test',
  JWT_SECRET: 'secreto-de-pruebas-con-mas-de-32-caracteres',
  FRONTEND_ORIGIN: 'http://localhost:5173',
});

let repo: MemoryRepository;
let app: ReturnType<typeof createApp>;

async function login(email: string, password: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return res.body.token;
}

beforeEach(async () => {
  repo = new MemoryRepository();
  await repo.addUser('Administrador', 'admin@gmail.com', 'Admin2026!', 'admin');
  await repo.addUser('Alondra', 'alondra@gmail.com', 'Alondra2026!');
  await repo.addUser('Bruno', 'bruno@gmail.com', 'Bruno2026!');
  app = createApp(repo, config);
});

describe('Salud y cabeceras', () => {
  it('GET /api/health responde 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('aplica cabeceras de seguridad (helmet) y oculta X-Powered-By', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('CORS solo autoriza el origen del frontend', async () => {
    const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const malo = await request(app).get('/api/health').set('Origin', 'http://evil.example');
    expect(malo.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('Autenticacion', () => {
  it('rechaza acceso sin token (401)', async () => {
    expect((await request(app).get('/api/pedidos')).status).toBe(200);
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
  });

  it('rechaza token falso, alterado o con otro algoritmo (401)', async () => {
    const falso = jwt.sign({ rol: 'admin' }, 'otro-secreto-cualquiera-de-32-caracteres!!', { subject: '1', issuer: 'pnksecurity-api' });
    expect((await request(app).get('/api/pedidos').set('Authorization', `Bearer ${falso}`)).status).toBe(401);

    const sinFirma = jwt.sign({ rol: 'admin', sub: '1', iss: 'pnksecurity-api' }, '', { algorithm: 'none' });
    expect((await request(app).get('/api/pedidos').set('Authorization', `Bearer ${sinFirma}`)).status).toBe(401);
  });

  it('rechaza token expirado (401)', async () => {
    const expirado = jwt.sign({ rol: 'cliente', exp: Math.floor(Date.now() / 1000) - 10 }, config.JWT_SECRET, { subject: '2', issuer: 'pnksecurity-api' });
    expect((await request(app).get('/api/pedidos').set('Authorization', `Bearer ${expirado}`)).status).toBe(401);
  });

  it('login con credenciales invalidas responde 401 generico', async () => {
    const r1 = await request(app).post('/api/auth/login').send({ email: 'alondra@gmail.com', password: 'mala' });
    const r2 = await request(app).post('/api/auth/login').send({ email: 'noexiste@gmail.com', password: 'mala' });
    expect(r1.status).toBe(401);
    expect(r2.status).toBe(401);
    expect(r1.body).toEqual(r2.body); // no revela si el email existe
  });

  it('login correcto devuelve token y nunca el hash', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'ALONDRA@gmail.com', password: 'Alondra2026!' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTypeOf('string');
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('el intento de inyeccion SQL en el login es rechazado como entrada invalida (400)', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: "' OR '1'='1", password: "' OR '1'='1" });
    expect(res.status).toBe(400);
  });
});

describe('Registro: entrada invalida se rechaza y no se guarda', () => {
  it.each([
    [{ nombre: 'A', email: 'nuevo@gmail.com', password: 'Clave12345' }, 'nombre corto'],
    [{ nombre: 'Nuevo', email: 'no-es-email', password: 'Clave12345' }, 'email invalido'],
    [{ nombre: 'Nuevo', email: 'nuevo@gmail.com', password: '1234' }, 'clave corta'],
    [{ nombre: 'Nuevo', email: 'nuevo@gmail.com', password: 'Clave12345', rol: 'admin' }, 'intenta asignarse rol admin'],
  ])('400 cuando %s (%s)', async (body) => {
    const antes = repo.usuarios.length;
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(repo.usuarios.length).toBe(antes);
  });

  it('registro valido crea un cliente con contrasena hasheada (bcrypt)', async () => {
    const res = await request(app).post('/api/auth/register').send({ nombre: 'Nuevo', email: 'nuevo@gmail.com', password: 'Clave12345' });
    expect(res.status).toBe(201);
    expect(res.body.usuario.rol).toBe('cliente');
    const guardado = await repo.findUserByEmail('nuevo@gmail.com');
    expect(guardado!.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(guardado!.passwordHash).not.toContain('Clave12345');
  });

  it('email duplicado responde 409', async () => {
    const res = await request(app).post('/api/auth/register').send({ nombre: 'Otra', email: 'alondra@gmail.com', password: 'Clave12345' });
    expect(res.status).toBe(409);
  });

  it('JSON mal formado responde 400 sin filtrar detalles internos', async () => {
    const res = await request(app).post('/api/auth/register').set('Content-Type', 'application/json').send('{"nombre":');
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toMatch(/at |stack|node_modules/i);
  });
});

describe('Catalogo publico', () => {
  it('lista restaurantes y menu', async () => {
    expect((await request(app).get('/api/restaurantes')).body.restaurantes).toHaveLength(2);
    const menu = await request(app).get('/api/restaurantes/1/menu');
    expect(menu.status).toBe(200);
    expect(menu.body.destacados).toHaveLength(1);
  });

  it('id no numerico o malicioso responde 400', async () => {
    expect((await request(app).get('/api/restaurantes/1%20OR%201=1')).status).toBe(400);
    expect((await request(app).get('/api/restaurantes/abc/menu')).status).toBe(400);
    expect((await request(app).get('/api/restaurantes/-5')).status).toBe(400);
  });

  it('restaurante inexistente responde 404', async () => {
    expect((await request(app).get('/api/restaurantes/999')).status).toBe(404);
  });
});

describe('Comentarios', () => {
  it('sin token no se puede comentar (401)', async () => {
    const res = await request(app).post('/api/restaurantes/1/comentarios').send({ comentario: 'Hola' });
    expect(res.status).toBe(401);
    expect(repo.comentarios).toHaveLength(0);
  });

  it('comentario vacio o demasiado largo es rechazado y no se guarda (400)', async () => {
    const token = await login('alondra@gmail.com', 'Alondra2026!');
    for (const comentario of ['   ', 'x'.repeat(1001)]) {
      const res = await request(app).post('/api/restaurantes/1/comentarios').set('Authorization', `Bearer ${token}`).send({ comentario });
      expect(res.status).toBe(400);
    }
    expect(repo.comentarios).toHaveLength(0);
  });

  it('el autor sale del token, no del cuerpo (no se puede suplantar)', async () => {
    const token = await login('alondra@gmail.com', 'Alondra2026!');
    const res = await request(app)
      .post('/api/restaurantes/1/comentarios')
      .set('Authorization', `Bearer ${token}`)
      .send({ comentario: 'Rico', usuario: 'Administrador' });
    expect(res.status).toBe(400); // campo extra no permitido (.strict)
    const ok = await request(app).post('/api/restaurantes/1/comentarios').set('Authorization', `Bearer ${token}`).send({ comentario: '<script>alert(1)</script>' });
    expect(ok.status).toBe(201);
    expect(ok.body.comentario.usuario).toBe('Alondra');
  });
});

describe('Pedidos: permisos y propiedad del recurso', () => {
  async function crearPedido(token: string) {
    return request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${token}`)
      .send({ restauranteId: 1, items: [{ itemId: 1, cantidad: 2 }, { itemId: 2, cantidad: 1 }] });
  }

  it('el total se calcula en el servidor con precios de la BD', async () => {
    const token = await login('alondra@gmail.com', 'Alondra2026!');
    const res = await crearPedido(token);
    expect(res.status).toBe(201);
    expect(res.body.pedido.total).toBe(2 * 3500 + 12500);
  });

  it('no permite enviar el precio desde el cliente (400)', async () => {
    const token = await login('alondra@gmail.com', 'Alondra2026!');
    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${token}`)
      .send({ restauranteId: 1, items: [{ itemId: 1, cantidad: 1, precio: 1 }] });
    expect(res.status).toBe(400);
    expect(repo.pedidos).toHaveLength(0);
  });

  it('rechaza items de otro restaurante y cantidades invalidas (400)', async () => {
    const token = await login('alondra@gmail.com', 'Alondra2026!');
    const otro = await request(app).post('/api/pedidos').set('Authorization', `Bearer ${token}`).send({ restauranteId: 1, items: [{ itemId: 3, cantidad: 1 }] });
    expect(otro.status).toBe(400);
    const negativa = await request(app).post('/api/pedidos').set('Authorization', `Bearer ${token}`).send({ restauranteId: 1, items: [{ itemId: 1, cantidad: -3 }] });
    expect(negativa.status).toBe(400);
    expect(repo.pedidos).toHaveLength(0);
  });

  it('un usuario NO puede ver el pedido de otro usuario (403)', async () => {
    const tokenAlondra = await login('alondra@gmail.com', 'Alondra2026!');
    const tokenBruno = await login('bruno@gmail.com', 'Bruno2026!');
    const pedido = (await crearPedido(tokenAlondra)).body.pedido;

    const propio = await request(app).get(`/api/pedidos/${pedido.id}`).set('Authorization', `Bearer ${tokenAlondra}`);
    expect(propio.status).toBe(200);

    const ajeno = await request(app).get(`/api/pedidos/${pedido.id}`).set('Authorization', `Bearer ${tokenBruno}`);
    expect(ajeno.status).toBe(403);

    const lista = await request(app).get('/api/pedidos').set('Authorization', `Bearer ${tokenBruno}`);
    expect(lista.body.pedidos).toHaveLength(0);
  });

  it('solo el admin puede cambiar el estado de un pedido', async () => {
    const tokenAlondra = await login('alondra@gmail.com', 'Alondra2026!');
    const tokenAdmin = await login('admin@gmail.com', 'Admin2026!');
    const pedido = (await crearPedido(tokenAlondra)).body.pedido;

    const cliente = await request(app).patch(`/api/pedidos/${pedido.id}/estado`).set('Authorization', `Bearer ${tokenAlondra}`).send({ estado: 'confirmado' });
    expect(cliente.status).toBe(403);
    expect(repo.pedidos[0].estado).toBe('pendiente');

    const admin = await request(app).patch(`/api/pedidos/${pedido.id}/estado`).set('Authorization', `Bearer ${tokenAdmin}`).send({ estado: 'confirmado' });
    expect(admin.status).toBe(200);
    expect(admin.body.pedido.estado).toBe('confirmado');
  });
});

describe('Configuracion', () => {
  it('no arranca sin JWT_SECRET o con uno debil', () => {
    expect(() => loadConfig({})).toThrow(/JWT_SECRET/);
    expect(() => loadConfig({ JWT_SECRET: 'corto' })).toThrow(/JWT_SECRET/);
  });
});
