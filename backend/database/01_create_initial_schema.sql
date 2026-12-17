-- Esquema inicial para una base NUEVA de VendeYA, luego de ejecutar
-- 00_create_database.sql. Ejecutar manualmente con un administrador MariaDB.
-- No usar sobre una base existente ni arrancar luego con el perfil local.
-- En cloud, Hibernate valida el esquema y Flyway está desactivado.
USE pos_bodega;

CREATE TABLE IF NOT EXISTS categorias (
    id BIGINT NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(100) NOT NULL,
    descripcion VARCHAR(500),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_categorias_nombre UNIQUE (nombre)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vendedores (
    id BIGINT NOT NULL AUTO_INCREMENT,
    identidad_keycloak VARCHAR(100),
    nombres VARCHAR(120) NOT NULL,
    apellidos VARCHAR(120) NOT NULL,
    correo VARCHAR(254) NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_vendedores_keycloak UNIQUE (identidad_keycloak),
    CONSTRAINT uk_vendedores_correo UNIQUE (correo)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS metodos_pago (
    id BIGINT NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(80) NOT NULL,
    requiere_referencia BOOLEAN NOT NULL DEFAULT FALSE,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    imagen_qr MEDIUMTEXT,
    modo_referencia VARCHAR(20) NOT NULL DEFAULT 'NO_REQUERIDA',
    PRIMARY KEY (id),
    CONSTRAINT uk_metodos_pago_nombre UNIQUE (nombre)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS clientes (
    id BIGINT NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(150) NOT NULL,
    documento VARCHAR(30),
    telefono VARCHAR(30),
    correo VARCHAR(254),
    consumidor_final BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (id),
    CONSTRAINT uk_clientes_documento UNIQUE (documento),
    INDEX idx_clientes_nombre (nombre)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS productos (
    id BIGINT NOT NULL AUTO_INCREMENT,
    codigo VARCHAR(50) NOT NULL,
    codigo_barras VARCHAR(100),
    nombre VARCHAR(150) NOT NULL,
    descripcion VARCHAR(500),
    imagen LONGTEXT,
    precio_compra DECIMAL(12, 2) NOT NULL,
    precio_venta DECIMAL(12, 2) NOT NULL,
    stock_minimo DECIMAL(12, 3) NOT NULL DEFAULT 0,
    unidad_venta VARCHAR(20) NOT NULL DEFAULT 'UNIDAD',
    categoria_id BIGINT NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_productos_codigo UNIQUE (codigo),
    CONSTRAINT uk_productos_codigo_barras UNIQUE (codigo_barras),
    CONSTRAINT fk_productos_categorias FOREIGN KEY (categoria_id) REFERENCES categorias (id),
    INDEX idx_productos_nombre (nombre),
    INDEX idx_productos_categoria_id (categoria_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inventario (
    producto_id BIGINT NOT NULL,
    stock_actual DECIMAL(12, 3) NOT NULL DEFAULT 0,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (producto_id),
    CONSTRAINT fk_inventario_productos FOREIGN KEY (producto_id) REFERENCES productos (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ventas (
    id BIGINT NOT NULL AUTO_INCREMENT,
    numero_comprobante VARCHAR(40) NOT NULL,
    vendedor_id BIGINT NOT NULL,
    cliente_id BIGINT NOT NULL,
    fecha_venta TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    subtotal DECIMAL(12, 2) NOT NULL,
    descuento DECIMAL(12, 2) NOT NULL DEFAULT 0,
    impuesto DECIMAL(12, 2) NOT NULL DEFAULT 0,
    total DECIMAL(12, 2) NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'COMPLETADA',
    motivo_anulacion VARCHAR(500),
    PRIMARY KEY (id),
    CONSTRAINT uk_ventas_numero_comprobante UNIQUE (numero_comprobante),
    CONSTRAINT fk_ventas_vendedores FOREIGN KEY (vendedor_id) REFERENCES vendedores (id),
    CONSTRAINT fk_ventas_clientes FOREIGN KEY (cliente_id) REFERENCES clientes (id),
    INDEX idx_ventas_fecha (fecha_venta),
    INDEX idx_ventas_vendedor_fecha (vendedor_id, fecha_venta),
    INDEX idx_ventas_estado (estado),
    INDEX idx_ventas_cliente_fecha (cliente_id, fecha_venta)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS detalles_venta (
    id BIGINT NOT NULL AUTO_INCREMENT,
    venta_id BIGINT NOT NULL,
    producto_id BIGINT NOT NULL,
    codigo_producto VARCHAR(50) NOT NULL,
    nombre_producto VARCHAR(150) NOT NULL,
    precio_unitario DECIMAL(12, 2) NOT NULL,
    costo_unitario DECIMAL(12, 2) NOT NULL DEFAULT 0,
    cantidad DECIMAL(12, 3) NOT NULL,
    descuento DECIMAL(12, 2) NOT NULL DEFAULT 0,
    subtotal DECIMAL(12, 2) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_detalles_venta_ventas FOREIGN KEY (venta_id) REFERENCES ventas (id),
    CONSTRAINT fk_detalles_venta_productos FOREIGN KEY (producto_id) REFERENCES productos (id),
    INDEX idx_detalles_venta_venta_id (venta_id),
    INDEX idx_detalles_venta_producto_id (producto_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pagos_venta (
    id BIGINT NOT NULL AUTO_INCREMENT,
    venta_id BIGINT NOT NULL,
    metodo_pago_id BIGINT NOT NULL,
    monto DECIMAL(12, 2) NOT NULL,
    referencia VARCHAR(120),
    PRIMARY KEY (id),
    CONSTRAINT fk_pagos_venta_ventas FOREIGN KEY (venta_id) REFERENCES ventas (id),
    CONSTRAINT fk_pagos_venta_metodos_pago FOREIGN KEY (metodo_pago_id) REFERENCES metodos_pago (id),
    INDEX idx_pagos_venta_venta_id (venta_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS movimientos_inventario (
    id BIGINT NOT NULL AUTO_INCREMENT,
    producto_id BIGINT NOT NULL,
    tipo VARCHAR(20) NOT NULL,
    cantidad DECIMAL(12, 3) NOT NULL,
    stock_anterior DECIMAL(12, 3) NOT NULL,
    stock_resultante DECIMAL(12, 3) NOT NULL,
    motivo VARCHAR(300) NOT NULL,
    venta_id BIGINT,
    actor_keycloak VARCHAR(100),
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_movimientos_inventario_productos FOREIGN KEY (producto_id) REFERENCES productos (id),
    CONSTRAINT fk_movimientos_inventario_ventas FOREIGN KEY (venta_id) REFERENCES ventas (id),
    INDEX idx_movimientos_producto_fecha (producto_id, creado_en),
    INDEX idx_movimientos_venta_id (venta_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS configuracion_negocio (
    id BIGINT NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(150) NOT NULL,
    identificacion_fiscal VARCHAR(30),
    direccion VARCHAR(300),
    telefono VARCHAR(30),
    correo VARCHAR(254),
    moneda VARCHAR(3) NOT NULL DEFAULT 'PEN',
    simbolo_moneda VARCHAR(12) NOT NULL DEFAULT 'S/',
    mensaje_pie_ticket VARCHAR(500),
    tamano_papel VARCHAR(2) NOT NULL DEFAULT '58',
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS solicitudes_productos (
    id BIGINT NOT NULL AUTO_INCREMENT,
    codigo_barras VARCHAR(100),
    nombre_sugerido VARCHAR(150),
    vendedor_id BIGINT NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE',
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_solicitudes_productos_vendedor FOREIGN KEY (vendedor_id) REFERENCES vendedores (id),
    INDEX idx_solicitudes_productos_estado_creado (estado, creado_en),
    INDEX idx_solicitudes_productos_codigo_estado (codigo_barras, estado),
    INDEX idx_solicitudes_productos_nombre_estado (nombre_sugerido, estado)
) ENGINE=InnoDB;

INSERT INTO metodos_pago (nombre, requiere_referencia, activo, modo_referencia)
SELECT 'Efectivo', FALSE, TRUE, 'NO_REQUERIDA'
WHERE NOT EXISTS (SELECT 1 FROM metodos_pago WHERE nombre = 'Efectivo');

INSERT INTO metodos_pago (nombre, requiere_referencia, activo, modo_referencia)
SELECT 'Tarjeta', TRUE, TRUE, 'OBLIGATORIA'
WHERE NOT EXISTS (SELECT 1 FROM metodos_pago WHERE nombre = 'Tarjeta');

INSERT INTO metodos_pago (nombre, requiere_referencia, activo, modo_referencia)
SELECT 'Transferencia', TRUE, TRUE, 'OBLIGATORIA'
WHERE NOT EXISTS (SELECT 1 FROM metodos_pago WHERE nombre = 'Transferencia');

INSERT INTO metodos_pago (nombre, requiere_referencia, activo, modo_referencia)
SELECT 'Yape', FALSE, TRUE, 'NO_REQUERIDA'
WHERE NOT EXISTS (SELECT 1 FROM metodos_pago WHERE LOWER(TRIM(nombre)) = 'yape');

INSERT INTO metodos_pago (nombre, requiere_referencia, activo, modo_referencia)
SELECT 'Plin', FALSE, TRUE, 'NO_REQUERIDA'
WHERE NOT EXISTS (SELECT 1 FROM metodos_pago WHERE LOWER(TRIM(nombre)) = 'plin');

INSERT INTO clientes (nombre, consumidor_final)
SELECT 'Consumidor final', TRUE
WHERE NOT EXISTS (SELECT 1 FROM clientes WHERE consumidor_final = TRUE);
