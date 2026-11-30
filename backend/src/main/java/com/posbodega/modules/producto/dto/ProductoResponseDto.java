package com.posbodega.modules.producto.dto;

import java.math.BigDecimal;
import java.time.Instant;

public record ProductoResponseDto(
        Long id,
        String codigo,
        String codigoBarras,
        String nombre,
        String descripcion,
        BigDecimal precioCompra,
        BigDecimal precioVenta,
        BigDecimal stockMinimo,
        Long categoriaId,
        String categoriaNombre,
        boolean activo,
        Instant creadoEn,
        Instant actualizadoEn
) {
}
