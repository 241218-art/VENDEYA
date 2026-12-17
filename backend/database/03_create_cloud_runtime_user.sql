-- Ejecutar con una cuenta administradora después de crear pos_bodega y el esquema.
-- Reemplaza los marcadores solo en la sesión SQL; no guardes credenciales aquí.
-- Usa el host/origen desde el que el backend cloud accede a MariaDB.
CREATE USER IF NOT EXISTS 'pos_bodega_runtime'@'<BACKEND_DB_HOST>'
    IDENTIFIED BY '<CONFIGURAR_CON_CONTRASENA_FUERTE>';

GRANT SELECT, INSERT, UPDATE, DELETE
    ON pos_bodega.* TO 'pos_bodega_runtime'@'<BACKEND_DB_HOST>';

FLUSH PRIVILEGES;
