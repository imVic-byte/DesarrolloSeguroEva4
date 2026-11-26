-- =====================================================================
-- PNKSecurity U3 - Esquema PostgreSQL (versionado)
-- Migrado desde el esquema MySQL de la Unidad 2 (Script_BD/pnk_security.sql)
-- Cambios de seguridad respecto a U2:
--   * Llaves foraneas reales (ON DELETE RESTRICT) entre todas las tablas
--   * Restricciones NOT NULL, UNIQUE y CHECK sobre datos de negocio
--   * usuarios.password_hash (bcrypt) en vez de contrasena en texto claro
--   * usuarios.rol con valores acotados ('admin' | 'cliente')
--   * comentarios ligados a un usuario real (no a un nombre de texto libre)
--   * pedidos / pedido_items para que el carrito quede asociado a su dueno
-- =====================================================================

BEGIN;

CREATE TABLE direcciones (
    id          SERIAL PRIMARY KEY,
    calle       VARCHAR(100) NOT NULL CHECK (length(trim(calle)) > 0),
    numero      VARCHAR(15)  NOT NULL,
    comuna      VARCHAR(100) NOT NULL,
    region      VARCHAR(100),
    creado      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizado TIMESTAMPTZ,
    eliminado   TIMESTAMPTZ
);

CREATE TABLE restaurantes (
    id             SERIAL PRIMARY KEY,
    rut            VARCHAR(12)  NOT NULL UNIQUE,
    nombre         VARCHAR(200) NOT NULL CHECK (length(trim(nombre)) > 0),
    fono           VARCHAR(45)  NOT NULL,
    mapa           VARCHAR(200),
    foto           VARCHAR(200),
    email          VARCHAR(100) CHECK (email IS NULL OR email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    creado         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizado    TIMESTAMPTZ,
    eliminado      TIMESTAMPTZ,
    direccion_id   INTEGER      NOT NULL REFERENCES direcciones(id) ON DELETE RESTRICT
);

CREATE TABLE cartas (
    id             SERIAL PRIMARY KEY,
    nombre         VARCHAR(45)  NOT NULL,
    orden          INTEGER      DEFAULT 0 CHECK (orden >= 0),
    visible        BOOLEAN      NOT NULL DEFAULT TRUE,
    foto           VARCHAR(200),
    creada         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizada    TIMESTAMPTZ,
    eliminada      TIMESTAMPTZ,
    restaurante_id INTEGER      NOT NULL REFERENCES restaurantes(id) ON DELETE RESTRICT
);

CREATE TABLE categorias (
    id          SERIAL PRIMARY KEY,
    nombre      VARCHAR(100) NOT NULL,
    visible     BOOLEAN      NOT NULL DEFAULT FALSE,
    foto        VARCHAR(200),
    orden       INTEGER      DEFAULT 0 CHECK (orden >= 0),
    creado      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizado TIMESTAMPTZ,
    eliminado   TIMESTAMPTZ,
    carta_id    INTEGER      NOT NULL REFERENCES cartas(id) ON DELETE RESTRICT
);

CREATE TABLE items (
    id            SERIAL PRIMARY KEY,
    nombre        VARCHAR(100) NOT NULL,
    descripcion   VARCHAR(300),
    tiempo        VARCHAR(100),
    observaciones VARCHAR(300),
    precio        INTEGER      NOT NULL CHECK (precio >= 0),
    visible       BOOLEAN      NOT NULL DEFAULT FALSE,
    destacado     BOOLEAN      NOT NULL DEFAULT FALSE,
    puntuacion    SMALLINT     NOT NULL DEFAULT 0 CHECK (puntuacion BETWEEN 0 AND 5),
    foto          VARCHAR(200),
    orden         INTEGER      DEFAULT 0 CHECK (orden >= 0),
    creado        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizado   TIMESTAMPTZ,
    eliminado     TIMESTAMPTZ,
    categoria_id  INTEGER      NOT NULL REFERENCES categorias(id) ON DELETE RESTRICT
);

CREATE TABLE usuarios (
    id            SERIAL PRIMARY KEY,
    nombre        VARCHAR(100) NOT NULL CHECK (length(trim(nombre)) >= 2),
    email         VARCHAR(255) NOT NULL,
    password_hash VARCHAR(100) NOT NULL CHECK (password_hash LIKE '$2%'),
    rol           VARCHAR(10)  NOT NULL DEFAULT 'cliente' CHECK (rol IN ('admin', 'cliente')),
    activo        BOOLEAN      NOT NULL DEFAULT TRUE,
    creado        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT usuarios_email_formato CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);
-- Unicidad de email sin distinguir mayusculas/minusculas
CREATE UNIQUE INDEX usuarios_email_unico ON usuarios (lower(email));

CREATE TABLE comentarios (
    id             SERIAL PRIMARY KEY,
    comentario     TEXT        NOT NULL CHECK (length(trim(comentario)) BETWEEN 1 AND 1000),
    creado         TIMESTAMPTZ NOT NULL DEFAULT now(),
    usuario_id     INTEGER     NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    restaurante_id INTEGER     NOT NULL REFERENCES restaurantes(id) ON DELETE RESTRICT
);

CREATE TABLE pedidos (
    id             SERIAL PRIMARY KEY,
    usuario_id     INTEGER     NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    restaurante_id INTEGER     NOT NULL REFERENCES restaurantes(id) ON DELETE RESTRICT,
    total          INTEGER     NOT NULL CHECK (total >= 0),
    estado         VARCHAR(15) NOT NULL DEFAULT 'pendiente'
                   CHECK (estado IN ('pendiente', 'confirmado', 'cancelado')),
    creado         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE pedido_items (
    pedido_id       INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    item_id         INTEGER NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
    cantidad        INTEGER NOT NULL CHECK (cantidad BETWEEN 1 AND 50),
    precio_unitario INTEGER NOT NULL CHECK (precio_unitario >= 0),
    PRIMARY KEY (pedido_id, item_id)
);

-- Indices para las consultas mas frecuentes de la API
CREATE INDEX cartas_restaurante_idx     ON cartas (restaurante_id);
CREATE INDEX categorias_carta_idx       ON categorias (carta_id);
CREATE INDEX items_categoria_idx        ON items (categoria_id);
CREATE INDEX comentarios_restaurante_idx ON comentarios (restaurante_id);
CREATE INDEX pedidos_usuario_idx        ON pedidos (usuario_id);

COMMIT;
