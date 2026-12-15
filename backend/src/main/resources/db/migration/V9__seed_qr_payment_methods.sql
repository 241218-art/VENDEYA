INSERT INTO metodos_pago (nombre, requiere_referencia, activo)
SELECT 'Yape', FALSE, TRUE
WHERE NOT EXISTS (
    SELECT 1
    FROM metodos_pago
    WHERE LOWER(TRIM(nombre)) = 'yape'
);

INSERT INTO metodos_pago (nombre, requiere_referencia, activo)
SELECT 'Plin', FALSE, TRUE
WHERE NOT EXISTS (
    SELECT 1
    FROM metodos_pago
    WHERE LOWER(TRIM(nombre)) = 'plin'
);
