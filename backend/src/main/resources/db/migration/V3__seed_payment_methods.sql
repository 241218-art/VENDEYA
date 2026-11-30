INSERT INTO metodos_pago (nombre, requiere_referencia, activo)
SELECT 'Efectivo', FALSE, TRUE
WHERE NOT EXISTS (SELECT 1 FROM metodos_pago WHERE nombre = 'Efectivo');

INSERT INTO metodos_pago (nombre, requiere_referencia, activo)
SELECT 'Tarjeta', TRUE, TRUE
WHERE NOT EXISTS (SELECT 1 FROM metodos_pago WHERE nombre = 'Tarjeta');

INSERT INTO metodos_pago (nombre, requiere_referencia, activo)
SELECT 'Transferencia', TRUE, TRUE
WHERE NOT EXISTS (SELECT 1 FROM metodos_pago WHERE nombre = 'Transferencia');

INSERT IGNORE INTO inventario (producto_id, stock_actual)
SELECT id, 0 FROM productos;
