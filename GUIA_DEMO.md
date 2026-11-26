# Guía de demo: PNKSecurity U3 (frontend y backend separados)

Objetivo de la clase: mostrar el **frontend (React + Vite)** y el **backend (Express + TypeScript)** separados y funcionando, la **base de datos PostgreSQL** con su esquema y las **consultas del backend**.

Todos los comandos son para **PowerShell**. Necesitas **3 terminales**: BD + demo, backend y frontend.

---

## 0. Antes de la clase (5 minutos)

1. Abre **Docker Desktop** y espera a que diga *Engine running*.
2. Abre la carpeta en VS Code:
   ```powershell
   cd C:\Users\bonva\OneDrive\Desktop\enfasis\DesarrolloseguroEv4
   code .
   ```

---

## 1. Levantar todo

### Terminal 1: base de datos
```powershell
cd C:\Users\bonva\OneDrive\Desktop\enfasis\DesarrolloseguroEv4
docker compose up -d
docker compose ps
```
Espera a que `pnk-postgres` diga **healthy**.

### Terminal 2: backend (Express, puerto 3000)
```powershell
cd C:\Users\bonva\OneDrive\Desktop\enfasis\DesarrolloseguroEv4\backend
npm run dev
```
Debe aparecer: `API escuchando en http://127.0.0.1:3000`.
**Deja esta terminal visible**: ahí se ve el log de cada consulta que llega a la API.

### Terminal 3: frontend (React + Vite, puerto 5173)
```powershell
cd C:\Users\bonva\OneDrive\Desktop\enfasis\DesarrolloseguroEv4\frontend
npm run dev
```
Abre **http://localhost:5173**.

---

## 2. Qué mostrar (en orden)

### A. Arquitectura separada (1 minuto)
"El frontend y el backend son dos proyectos independientes, cada uno con su `package.json`, y se comunican solo por HTTP (`/api`)."

| Pieza | Tecnología | Puerto | Carpeta |
|---|---|---|---|
| Frontend | React 19 + TypeScript + Vite | 5173 | `frontend/` |
| Backend (API REST) | Node.js + Express 5 + TypeScript | 3000 | `backend/` |
| Base de datos | PostgreSQL 17 en Docker | 5432 | `database/` |

Archivos para mostrar en VS Code:
- `frontend/vite.config.ts`: el **proxy** de Vite que manda `/api` al backend (en AWS lo hará Nginx).
- `frontend/src/lib/api.ts`: cómo React llama a la API con `fetch`.
- `backend/src/app.ts`: Express con `helmet`, CORS restringido y las rutas.

### B. La app funcionando (2 minutos)
En http://localhost:5173:
1. Cambia de restaurante con el selector (los datos vienen de PostgreSQL).
2. Inicia sesión con **alondra@gmail.com / Alondra2026!**
3. Agrega productos y **confirma el pedido**. Muéstralo en **Mis pedidos**.
4. Escribe un comentario.

Mientras lo haces, apunta a la **Terminal 2**: aparece cada petición, por ejemplo `POST /api/pedidos 201`.

### C. La API directo, sin el frontend (2 minutos)
Esto demuestra que el backend es independiente. En la **Terminal 1**:
```powershell
# Health check (el que usará el balanceador de AWS)
curl.exe http://127.0.0.1:3000/api/health

# Restaurantes y carta en JSON
curl.exe http://127.0.0.1:3000/api/restaurantes
curl.exe http://127.0.0.1:3000/api/restaurantes/1/menu

# Sin token: rechazado (401)
curl.exe -i http://127.0.0.1:3000/api/pedidos

# Intento de inyección SQL en el id: rechazado (400)
curl.exe -i "http://127.0.0.1:3000/api/restaurantes/1%20OR%201=1"

# Login: devuelve un token JWT
curl.exe -X POST http://127.0.0.1:3000/api/auth/login -H "Content-Type: application/json" -d '{\"email\":\"alondra@gmail.com\",\"password\":\"Alondra2026!\"}'
```
También se puede abrir http://127.0.0.1:3000/api/restaurantes en el navegador.

### D. Esquema de PostgreSQL (3 minutos)
Abre `database/01_schema.sql` en VS Code y luego consulta la base en vivo:
```powershell
# Entrar a PostgreSQL como administrador
docker exec -it pnk-postgres psql -U pnk_admin -d pnksecurity
```
Dentro de `psql`:
```sql
\dt                         -- lista de tablas
\d usuarios                 -- columnas, CHECK, UNIQUE (email) y formato bcrypt
\d pedidos                  -- llaves foráneas a usuarios y restaurantes
SELECT id, email, rol, left(password_hash, 20) AS hash FROM usuarios;   -- contraseñas hasheadas, nunca en texto plano
SELECT * FROM pedidos;      -- el pedido que hiciste en la demo
\q
```

### E. Permisos mínimos de la cuenta de la API (1 minuto)
La API **no** usa el administrador: usa `pnk_app_user` (ver `database/03_app_user.sh`).
```powershell
# Leer sí puede
docker exec -it pnk-postgres psql -U pnk_app_user -d pnksecurity -c "SELECT count(*) FROM items;"

# Borrar o modificar el catálogo NO (permission denied)
docker exec -it pnk-postgres psql -U pnk_app_user -d pnksecurity -c "DELETE FROM usuarios;"
docker exec -it pnk-postgres psql -U pnk_app_user -d pnksecurity -c "DROP TABLE items;"
```

### F. Consultas del backend (2 minutos)
Abre `backend/src/pgRepository.ts`: **todas** las consultas usan parámetros `$1, $2` (nada concatenado). Por ejemplo, `findUserByEmail` y `getMenu`.

Compáralo con la U2 (`carrito.php` del repo anterior), donde se hacía `"... where id=".$_POST['iditems']`, que era vulnerable a SQL injection.

Otros archivos clave:
- `backend/src/schemas.ts`: validación de entradas con **zod**.
- `backend/src/middleware/auth.ts`: JWT y control por roles.
- `backend/src/routes/pedidos.ts`: un usuario no puede ver el pedido de otro (403) y el precio sale de la BD, no del cliente.

### G. Pruebas automatizadas (1 minuto)
En una terminal nueva:
```powershell
cd C:\Users\bonva\OneDrive\Desktop\enfasis\DesarrolloseguroEv4\backend
npm test        # 28 pruebas: 401/403, inyección, datos de otro usuario, validaciones
cd ..\frontend
npm test        # 14 pruebas: formato, validaciones, carrito
npm run build   # genera dist/, lo que Jenkins publicará en Nginx
```

---

## 3. Apagar todo
- Terminales 2 y 3: `Ctrl + C`
- Base de datos: `docker compose stop` (en la raíz del repo)

## 4. Si algo falla
| Síntoma | Solución |
|---|---|
| La web dice "No se pudo conectar con el servidor" | El backend (Terminal 2) no está corriendo |
| `docker` no responde | Abre Docker Desktop y espera a *Engine running* |
| El backend dice `password authentication failed` | Ejecuta `docker compose down -v` y luego `docker compose up -d` (**borra los datos de prueba**, como pedidos y comentarios) |
| `Cannot find native binding` en el frontend | Borra `frontend\node_modules` y ejecuta `npm install` (con OneDrive en pausa) |
