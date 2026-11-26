# PNKSecurity U3: React + Express + PostgreSQL

Migración de PNKSecurity (Unidad 2, PHP + MySQL) al stack de la Unidad 3 de CI3064 Desarrollo Seguro:

| Capa | Tecnología |
| :--- | :--- |
| Frontend | React 19 + TypeScript (Vite) |
| Backend | Node.js 22 + Express 5 + TypeScript |
| Base de datos | PostgreSQL 17 (Docker en local, RDS en AWS) |
| Pruebas | Vitest + Supertest |
| CI/CD | Jenkinsfile (para la EC2 de Jenkins) |

El código PHP original queda intacto en la carpeta superior como referencia de la Unidad 2.

---

## 1. Requisitos

- **Node.js 22.12 o superior** (`node -v`)
- **Docker Desktop** abierto y corriendo (solo para PostgreSQL)
- Git

No hace falta instalar PostgreSQL: corre dentro de Docker.

---

## 2. Levantar el proyecto en localhost (primera vez)

Abra una terminal (PowerShell) en la raíz del repositorio (`DesarrolloseguroEv4`).

### Paso 1: Variables de entorno

```powershell
copy .env.example .env
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
```

Edite los archivos:

- `.env` (raíz): cambie `POSTGRES_PASSWORD` y `PNK_APP_PASSWORD` por claves propias.
- `backend\.env`:
  - `DB_PASS` = **la misma** clave que puso en `PNK_APP_PASSWORD`.
  - `JWT_SECRET` = un secreto largo. Genérelo con:
    ```powershell
    node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
    ```
- `frontend\.env`: no necesita cambios.

> Los archivos `.env` **nunca** se suben a Git (están en `.gitignore`).

### Paso 2: Base de datos (PostgreSQL en Docker)

```powershell
docker compose up -d
docker compose ps
```

Espere hasta que `pnk-postgres` aparezca como `healthy`. La primera vez se ejecutan automáticamente:

1. `database/01_schema.sql`: tablas, llaves foráneas y restricciones.
2. `database/02_seed.sql`: datos de prueba (restaurantes, cartas e ítems de la U2, más usuarios con bcrypt).
3. `database/03_app_user.sh`: crea `pnk_app_user` con permisos acotados (la API usa esta cuenta, nunca la de administrador).

### Paso 3: Backend (API en http://localhost:3000)

```powershell
cd backend
npm install
npm run dev
```

Debe aparecer `API escuchando en http://127.0.0.1:3000`. Para comprobarlo, abra http://127.0.0.1:3000/api/health en el navegador, que debe responder `{"status":"ok"}`.

Deje esta terminal abierta.

### Paso 4: Frontend (http://localhost:5173)

En **otra** terminal:

```powershell
cd frontend
npm install
npm run dev
```

Abra **http://localhost:5173**. Vite reenvía `/api` al backend, igual que hará Nginx en AWS.

### Usuarios de prueba

| Email | Contraseña | Rol |
| :--- | :--- | :--- |
| `admin@gmail.com` | `Admin2026!` | admin |
| `alondra@gmail.com` | `Alondra2026!` | cliente |

Las contraseñas de la U2 (`admin01`, `alondra01`) no cumplen la nueva política (mínimo 8 caracteres, con letras y números), por eso cambiaron. También puede registrar usuarios nuevos desde la app.

---

## 3. Uso diario

```powershell
docker compose up -d                 # BD (si no está corriendo)
cd backend;  npm run dev             # terminal 1
cd frontend; npm run dev             # terminal 2
```

### Pruebas automatizadas

```powershell
cd backend;  npm test     # 28 pruebas de seguridad de la API (no necesitan BD)
cd frontend; npm test     # 14 pruebas de lógica (formato, validaciones, carrito)
```

### Compilar como en producción

```powershell
cd backend;  npm run build    # genera backend/dist
cd frontend; npm run build    # genera frontend/dist (lo que Jenkins publica en Nginx)
```

### Reiniciar la base de datos

Esto **borra todos los datos locales** y vuelve a ejecutar los scripts de `database/`:

```powershell
docker compose down -v
docker compose up -d
```

---

## 4. Estructura

```plaintext
DesarrolloseguroEv4/
├── docker-compose.yml       # PostgreSQL local (solo escucha en 127.0.0.1)
├── Jenkinsfile              # Pipeline CI/CD (siguiente clase)
├── .env.example             # Claves de la BD local
├── database/
│   ├── 01_schema.sql        # Esquema versionado con restricciones
│   ├── 02_seed.sql          # Datos de prueba
│   ├── 03_app_user.sh       # Cuenta pnk_app_user (Docker local)
│   └── 03_app_user.sql.example  # Mismo SQL para ejecutarlo a mano en RDS
├── backend/
│   ├── Dockerfile           # node:22-alpine, usuario sin root, puerto 3000
│   ├── .env.example
│   ├── src/
│   │   ├── index.ts         # Arranque del servidor
│   │   ├── app.ts           # Express: helmet, CORS, rutas, errores
│   │   ├── config.ts        # Variables de entorno validadas
│   │   ├── schemas.ts       # Validación de entradas (zod)
│   │   ├── pgRepository.ts  # Consultas SQL parametrizadas
│   │   ├── middleware/      # auth (JWT + roles) y manejo de errores
│   │   └── routes/          # auth, restaurantes, pedidos
│   └── tests/               # Pruebas de la API
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── components/      # Carta, carrito, comentarios, login, pedidos
│   │   └── lib/             # API, validaciones, carrito, formato
│   ├── public/              # Imágenes migradas de la U2
│   └── tests/
└── deploy/
    └── nginx-pnk-app.conf   # Configuración Nginx de referencia para la EC2
```

---

## 5. API REST

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| GET | `/api/health` | Público | Health check (ALB / Jenkins) |
| POST | `/api/auth/register` | Público | Registro (rol siempre `cliente`) |
| POST | `/api/auth/login` | Público | Login, devuelve JWT (1 h) |
| GET | `/api/auth/me` | Token | Usuario actual |
| GET | `/api/restaurantes` | Público | Lista de restaurantes |
| GET | `/api/restaurantes/:id` | Público | Detalle |
| GET | `/api/restaurantes/:id/menu` | Público | Destacados, cartas, categorías e ítems |
| GET | `/api/restaurantes/:id/comentarios` | Público | Comentarios |
| POST | `/api/restaurantes/:id/comentarios` | Token | Comentar (autor tomado del token) |
| POST | `/api/pedidos` | Token | Crear pedido (precios desde la BD) |
| GET | `/api/pedidos` | Token | Mis pedidos |
| GET | `/api/pedidos/:id` | Token (dueño o admin) | Detalle; otro usuario recibe 403 |
| PATCH | `/api/pedidos/:id/estado` | Token (admin) | Cambiar estado |

---

## 6. Vulnerabilidades de la U2 y cómo quedan en la U3

| U2 (PHP) | U3 |
| :--- | :--- |
| SQLi en `carrito.php` (`iditems`) y `mostrar_carrito.php` (`?id=`) | Todas las consultas usan parámetros `$1, $2`. Los ids se validan como enteros positivos con zod. |
| Login aceptaba contraseñas en texto plano | Solo bcrypt (costo 12). La BD tiene un `CHECK` que exige formato bcrypt en `password_hash`. |
| Contraseña mínima de 4 caracteres | Mínimo 8, con letras y números, validado en el servidor. |
| Comentarios con nombre de usuario libre | `usuario_id` sale del token JWT, con llave foránea. |
| Carrito en sesión y precio confiado al cliente | El servidor calcula el total con precios de la BD y valida que los ítems sean del restaurante. |
| Sin control de propiedad | `GET /api/pedidos/:id` devuelve 403 si el pedido es de otro usuario. |
| `info.php` con `phpinfo()` | No existe. `X-Powered-By` desactivado y errores genéricos sin stack trace. |
| Cookies sin flags | JWT en `Authorization: Bearer` (no hay cookies, así que no hay CSRF), con expiración de 1 h. Se guarda en `sessionStorage`, que se borra al cerrar la pestaña. |
| Credenciales en código | Todo por variables de entorno. La API no arranca si falta `JWT_SECRET` o si es débil. |
| Sin cabeceras de seguridad | `helmet` (CSP, HSTS, nosniff, etc.) y CORS restringido a `FRONTEND_ORIGIN`. |
| Fuerza bruta en login | Límite de 10 intentos por IP cada 15 min y respuesta idéntica para un email inexistente. |
| Usuario root de MySQL | `pnk_app_user` sin superusuario, sin DDL y sin `DELETE`. El catálogo es solo lectura. |

---

## 7. Notas para el despliegue en AWS (siguiente clase)

- **RDS**: ejecutar `01_schema.sql`, `02_seed.sql` y luego `03_app_user.sql.example` (cambiando la contraseña) con el usuario maestro. En `backend/.env` del servidor usar `DB_HOST=<endpoint RDS>`, `DB_SSL=true` y `DB_SSL_CA_FILE` apuntando al bundle de certificados de RDS (`global-bundle.pem`).
- **Backend**: `docker build -t pnk-backend:latest backend` y luego `docker run ... -p 127.0.0.1:3000:3000 --env-file /opt/pnk-backend/.env pnk-backend:latest`. En el `.env` del servidor poner `FRONTEND_ORIGIN=https://<dominio-del-ALB>`.
- **Nginx**: ver `deploy/nginx-pnk-app.conf`.
- **Jenkins**: el `Jenkinsfile` está en la raíz del repositorio (Script Path: `Jenkinsfile`) y usa las carpetas `backend/` y `frontend/`.
- **Imágenes de restaurantes**: solo existen las fotos de los restaurantes 1 y 2 (migradas de la U2). Para el resto se muestra un ícono.

---

## 8. Solución de problemas

| Problema | Solución |
| :--- | :--- |
| `Configuracion invalida: JWT_SECRET...` | Falta `backend\.env` o el `JWT_SECRET` tiene menos de 32 caracteres. |
| La API dice `password authentication failed for user "pnk_app_user"` | `DB_PASS` no coincide con `PNK_APP_PASSWORD`. Corrija el valor y **reinicie la BD** (sección 3), porque la cuenta se crea solo la primera vez. |
| `port is already allocated` al hacer `docker compose up` | Ya tiene otro PostgreSQL en el puerto 5432. Ponga `PG_PORT=5433` en `.env` y `DB_PORT=5433` en `backend\.env`. |
| La web muestra "No se pudo conectar con el servidor" | El backend no está corriendo (paso 3). |
| `docker: command not found` o error de conexión | Abra Docker Desktop y espere a que termine de iniciar. |
| `03_app_user.sh: not found` o `\r` en los logs de Docker | El archivo quedó con fin de línea de Windows (CRLF). Ábralo en VS Code, cambie `CRLF` a `LF` (esquina inferior derecha), guarde y reinicie la BD. |
