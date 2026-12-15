package com.posbodega.modules.venta.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;
import java.util.List;

public record VentaRequestDto(
        @NotNull @Positive Long vendedorId,
        @Positive Long clienteId,
        @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal descuento,
        @NotEmpty List<@Valid LineaVentaRequestDto> detalles,
        @NotEmpty List<@Valid PagoVentaRequestDto> pagos
) {
    public record LineaVentaRequestDto(
            @NotNull @Positive Long productoId,
            @NotNull @DecimalMin("0.001") @Digits(integer = 9, fraction = 3) BigDecimal cantidad
    ) { }

    public record PagoVentaRequestDto(
            @NotNull @Positive Long metodoPagoId,
            @NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal monto,
            @jakarta.validation.constraints.Size(max = 120) String referencia
    ) { }
}
