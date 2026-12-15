package com.posbodega.modules.producto.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import com.posbodega.modules.producto.domain.UnidadVenta;

import java.math.BigDecimal;
import java.time.Instant;

@Schema(requiredProperties = {
        "id", "codigo", "nombre", "precioCompra", "precioVenta", "stockMinimo", "unidadVenta", "categoriaId", "activo"
})
public record ProductoResponseDto(
        Long id,
        String codigo,
        String codigoBarras,
        String nombre,
        String descripcion,
        String imagen,
        BigDecimal precioCompra,
        BigDecimal precioVenta,
        BigDecimal stockMinimo,
        UnidadVenta unidadVenta,
        Long categoriaId,
        String categoriaNombre,
        boolean activo,
        Instant creadoEn,
        Instant actualizadoEn
) {
}
