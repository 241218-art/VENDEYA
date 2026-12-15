package com.posbodega.modules.producto.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import com.posbodega.modules.producto.domain.UnidadVenta;

import java.math.BigDecimal;

public record ProductoPatchDto(
        @Size(max = 50) String codigo,
        @Size(max = 100) String codigoBarras,
        @Size(max = 150) String nombre,
        @Size(max = 500) String descripcion,
        @Size(max = 700000) String imagen,
        @DecimalMin(value = "0.00") BigDecimal precioCompra,
        @DecimalMin(value = "0.00") BigDecimal precioVenta,
        @DecimalMin(value = "0.000") BigDecimal stockMinimo,
        UnidadVenta unidadVenta,
        @Positive Long categoriaId,
        Boolean activo
) {
}
