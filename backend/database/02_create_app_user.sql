-- Replace locally before execution; do not save or commit the password.
CREATE USER IF NOT EXISTS 'pos_bodega_app'@'localhost'
    IDENTIFIED VIA mysql_native_password USING PASSWORD('REPLACE_WITH_A_STRONG_PASSWORD');

GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES
    ON pos_bodega.* TO 'pos_bodega_app'@'localhost';
