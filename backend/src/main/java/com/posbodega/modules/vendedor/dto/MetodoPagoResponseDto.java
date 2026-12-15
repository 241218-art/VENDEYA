package com.posbodega.modules.vendedor.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import com.posbodega.modules.vendedor.domain.ModoReferencia;

@Schema(requiredProperties = {"id", "nombre", "requiereReferencia", "modoReferencia", "activo"})
public record MetodoPagoResponseDto(Long id, String nombre, boolean requiereReferencia, ModoReferencia modoReferencia, String imagenQr, boolean activo) {
    public MetodoPagoResponseDto(Long id, String nombre, boolean requiereReferencia, boolean activo) {
        this(id, nombre, requiereReferencia, requiereReferencia ? ModoReferencia.OBLIGATORIA : ModoReferencia.NO_REQUERIDA, null, activo);
    }
}
