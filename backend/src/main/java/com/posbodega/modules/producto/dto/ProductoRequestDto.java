package com.posbodega.modules.producto.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import com.posbodega.modules.producto.domain.UnidadVenta;

import java.math.BigDecimal;

public record ProductoRequestDto(
        @Size(max = 50) String codigo,
        @Size(max = 100) String codigoBarras,
        @NotBlank @Size(max = 150) String nombre,
        @Size(max = 500) String descripcion,
        @Size(max = 700000) String imagen,
        @DecimalMin(value = "0.000") BigDecimal stockInicial,
        @NotNull @DecimalMin(value = "0.00") BigDecimal precioCompra,
        @NotNull @DecimalMin(value = "0.00") BigDecimal precioVenta,
        @NotNull @DecimalMin(value = "0.000") BigDecimal stockMinimo,
        @NotNull UnidadVenta unidadVenta,
        @NotNull @Positive Long categoriaId
) {
}
