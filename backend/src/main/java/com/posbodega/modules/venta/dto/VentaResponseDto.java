package com.posbodega.modules.venta.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@Schema(requiredProperties = {
        "id", "numeroComprobante", "fechaVenta", "vendedorId", "vendedor", "subtotal", "descuento",
        "impuesto", "total", "ganancia", "estado", "detalles", "pagos"
})
public record VentaResponseDto(
        Long id,
        String numeroComprobante,
        Instant fechaVenta,
        Long vendedorId,
        String vendedor,
        Long clienteId,
        String cliente,
        BigDecimal subtotal,
        BigDecimal descuento,
        BigDecimal impuesto,
        BigDecimal total,
        BigDecimal ganancia,
        String estado,
        String motivoAnulacion,
        List<DetalleResponseDto> detalles,
        List<PagoResponseDto> pagos
) {
    @Schema(requiredProperties = {"codigo", "producto", "precioUnitario", "costoUnitario", "cantidad", "descuento", "subtotal"})
    public record DetalleResponseDto(
            String codigo,
            String producto,
            BigDecimal precioUnitario,
            BigDecimal costoUnitario,
            BigDecimal cantidad,
            BigDecimal descuento,
            BigDecimal subtotal
    ) { }

    @Schema(requiredProperties = {"metodoPago", "monto"})
    public record PagoResponseDto(String metodoPago, BigDecimal monto, String referencia) { }
}
