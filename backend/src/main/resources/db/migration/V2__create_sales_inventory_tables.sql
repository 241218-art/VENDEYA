CREATE TABLE vendedores (
    id BIGINT NOT NULL AUTO_INCREMENT,
    identidad_keycloak VARCHAR(100) NOT NULL,
    nombres VARCHAR(120) NOT NULL,
    apellidos VARCHAR(120) NOT NULL,
    correo VARCHAR(254) NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_vendedores_keycloak UNIQUE (identidad_keycloak),
    CONSTRAINT uk_vendedores_correo UNIQUE (correo)
);

CREATE TABLE metodos_pago (
    id BIGINT NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(80) NOT NULL,
    requiere_referencia BOOLEAN NOT NULL DEFAULT FALSE,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (id),
    CONSTRAINT uk_metodos_pago_nombre UNIQUE (nombre)
);

CREATE TABLE inventario (
    producto_id BIGINT NOT NULL,
    stock_actual DECIMAL(12, 3) NOT NULL DEFAULT 0,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (producto_id),
    CONSTRAINT fk_inventario_productos FOREIGN KEY (producto_id) REFERENCES productos (id)
);

CREATE TABLE ventas (
    id BIGINT NOT NULL AUTO_INCREMENT,
    numero_comprobante VARCHAR(40) NOT NULL,
    vendedor_id BIGINT NOT NULL,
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
    INDEX idx_ventas_fecha (fecha_venta),
    INDEX idx_ventas_vendedor_fecha (vendedor_id, fecha_venta),
    INDEX idx_ventas_estado (estado)
);

CREATE TABLE detalles_venta (
    id BIGINT NOT NULL AUTO_INCREMENT,
    venta_id BIGINT NOT NULL,
    producto_id BIGINT NOT NULL,
    codigo_producto VARCHAR(50) NOT NULL,
    nombre_producto VARCHAR(150) NOT NULL,
    precio_unitario DECIMAL(12, 2) NOT NULL,
    cantidad DECIMAL(12, 3) NOT NULL,
    descuento DECIMAL(12, 2) NOT NULL DEFAULT 0,
    subtotal DECIMAL(12, 2) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_detalles_venta_ventas FOREIGN KEY (venta_id) REFERENCES ventas (id),
    CONSTRAINT fk_detalles_venta_productos FOREIGN KEY (producto_id) REFERENCES productos (id),
    INDEX idx_detalles_venta_venta_id (venta_id),
    INDEX idx_detalles_venta_producto_id (producto_id)
);

CREATE TABLE pagos_venta (
    id BIGINT NOT NULL AUTO_INCREMENT,
    venta_id BIGINT NOT NULL,
    metodo_pago_id BIGINT NOT NULL,
    monto DECIMAL(12, 2) NOT NULL,
    referencia VARCHAR(120),
    PRIMARY KEY (id),
    CONSTRAINT fk_pagos_venta_ventas FOREIGN KEY (venta_id) REFERENCES ventas (id),
    CONSTRAINT fk_pagos_venta_metodos_pago FOREIGN KEY (metodo_pago_id) REFERENCES metodos_pago (id),
    INDEX idx_pagos_venta_venta_id (venta_id)
);

CREATE TABLE movimientos_inventario (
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
);

CREATE TABLE configuracion_negocio (
    id BIGINT NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(150) NOT NULL,
    identificacion_fiscal VARCHAR(30),
    direccion VARCHAR(300),
    telefono VARCHAR(30),
    correo VARCHAR(254),
    moneda CHAR(3) NOT NULL DEFAULT 'PEN',
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id)
);
