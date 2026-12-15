package com.posbodega.modules.inventario.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.Instant;

@Schema(requiredProperties = {
        "id", "productoId", "codigo", "producto", "tipo", "cantidad", "stockAnterior", "stockResultante", "creadoEn"
})
public record MovimientoInventarioResponseDto(
        Long id,
        Long productoId,
        String codigo,
        String producto,
        String tipo,
        BigDecimal cantidad,
        BigDecimal stockAnterior,
        BigDecimal stockResultante,
        String motivo,
        Long ventaId,
        String actorKeycloak,
        Instant creadoEn
) {
}
