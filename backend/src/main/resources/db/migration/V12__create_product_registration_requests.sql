CREATE TABLE solicitudes_productos (
    id BIGINT NOT NULL AUTO_INCREMENT,
    codigo_barras VARCHAR(100) NOT NULL,
    vendedor_id BIGINT NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE',
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_solicitudes_productos_vendedor
        FOREIGN KEY (vendedor_id) REFERENCES vendedores (id),
    INDEX idx_solicitudes_productos_estado_creado (estado, creado_en),
    INDEX idx_solicitudes_productos_codigo_estado (codigo_barras, estado)
);
