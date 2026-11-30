package com.posbodega.modules.inventario.dto;

import java.math.BigDecimal;
import java.time.Instant;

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
