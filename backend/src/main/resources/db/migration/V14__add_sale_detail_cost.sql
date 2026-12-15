ALTER TABLE detalles_venta
    ADD COLUMN costo_unitario DECIMAL(12, 2) NOT NULL DEFAULT 0;

UPDATE detalles_venta dv
JOIN productos p ON p.id = dv.producto_id
SET dv.costo_unitario = COALESCE(p.precio_compra, 0);

ALTER TABLE solicitudes_productos
    MODIFY COLUMN codigo_barras VARCHAR(100) NULL,
    ADD COLUMN nombre_sugerido VARCHAR(150) NULL AFTER codigo_barras,
    ADD INDEX idx_solicitudes_productos_nombre_estado (nombre_sugerido, estado);
