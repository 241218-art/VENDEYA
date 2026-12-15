ALTER TABLE configuracion_negocio
    ADD COLUMN simbolo_moneda VARCHAR(12) NOT NULL DEFAULT 'S/',
    ADD COLUMN mensaje_pie_ticket VARCHAR(500) NULL,
    ADD COLUMN tamano_papel VARCHAR(2) NOT NULL DEFAULT '58';
