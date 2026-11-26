#!/bin/sh
# =====================================================================
# PNKSecurity U3 - Cuenta de aplicacion con permisos acotados
# Lo ejecuta automaticamente el contenedor de PostgreSQL (docker compose)
# la primera vez que se crea el volumen. La contrasena viene de la variable
# de entorno PNK_APP_PASSWORD (archivo .env, que NO se sube a Git).
#
# En RDS se ejecuta el mismo SQL a mano (ver database/03_app_user.sql.example).
# =====================================================================
set -eu

: "${PNK_APP_PASSWORD:?Defina PNK_APP_PASSWORD en el archivo .env}"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
     -v app_pass="$PNK_APP_PASSWORD" <<'SQL'
CREATE ROLE pnk_app_user WITH LOGIN PASSWORD :'app_pass'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT CONNECT ON DATABASE pnksecurity TO pnk_app_user;
GRANT USAGE ON SCHEMA public TO pnk_app_user;

-- Catalogo: solo lectura
GRANT SELECT ON direcciones, restaurantes, cartas, categorias, items TO pnk_app_user;
-- Datos que la API crea/modifica (sin DELETE, sin DDL)
GRANT SELECT, INSERT ON usuarios, comentarios, pedido_items TO pnk_app_user;
GRANT SELECT, INSERT, UPDATE (estado) ON pedidos TO pnk_app_user;
GRANT USAGE, SELECT ON SEQUENCE usuarios_id_seq, comentarios_id_seq, pedidos_id_seq TO pnk_app_user;
SQL

echo "[pnk] Usuario pnk_app_user creado con permisos acotados"
