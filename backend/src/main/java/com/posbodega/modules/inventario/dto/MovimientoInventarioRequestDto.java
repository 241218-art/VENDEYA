package com.posbodega.modules.inventario.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record MovimientoInventarioRequestDto(
        @NotNull @Positive Long productoId,
        @NotBlank String tipo,
        @NotNull @DecimalMin(value = "0.001") BigDecimal cantidad,
        @NotBlank @Size(max = 300) String motivo
) {
}
