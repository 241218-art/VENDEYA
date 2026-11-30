package com.posbodega.modules.inventario.dto;

import java.math.BigDecimal;
import java.time.Instant;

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
