ALTER TABLE metodos_pago
    ADD COLUMN modo_referencia VARCHAR(20) NOT NULL DEFAULT 'NO_REQUERIDA';

UPDATE metodos_pago
SET modo_referencia = CASE
    WHEN requiere_referencia = TRUE THEN 'OBLIGATORIA'
    ELSE 'NO_REQUERIDA'
END;
