CREATE TABLE clientes (
    id BIGINT NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(150) NOT NULL,
    documento VARCHAR(30),
    telefono VARCHAR(30),
    correo VARCHAR(254),
    consumidor_final BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (id),
    CONSTRAINT uk_clientes_documento UNIQUE (documento),
    INDEX idx_clientes_nombre (nombre)
);

INSERT INTO clientes (nombre, consumidor_final)
VALUES ('Consumidor final', TRUE);

ALTER TABLE ventas
    ADD COLUMN cliente_id BIGINT NULL;

UPDATE ventas
SET cliente_id = (
    SELECT id
    FROM clientes
    WHERE consumidor_final = TRUE
    LIMIT 1
)
WHERE cliente_id IS NULL;

ALTER TABLE ventas
    MODIFY COLUMN cliente_id BIGINT NOT NULL,
    ADD CONSTRAINT fk_ventas_clientes FOREIGN KEY (cliente_id) REFERENCES clientes (id),
    ADD INDEX idx_ventas_cliente_fecha (cliente_id, fecha_venta);
