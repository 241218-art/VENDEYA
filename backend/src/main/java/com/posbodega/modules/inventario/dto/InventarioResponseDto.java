package com.posbodega.modules.inventario.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.Instant;

@Schema(requiredProperties = {"productoId", "codigo", "producto", "stockActual", "stockMinimo", "stockBajo"})
public record InventarioResponseDto(
        Long productoId,
        String codigo,
        String producto,
        BigDecimal stockActual,
        BigDecimal stockMinimo,
        boolean stockBajo,
        Instant actualizadoEn
) {
}
