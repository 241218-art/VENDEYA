package com.posbodega.modules.venta.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record VentaResponseDto(
        Long id,
        String numeroComprobante,
        Instant fechaVenta,
        Long vendedorId,
        String vendedor,
        BigDecimal subtotal,
        BigDecimal descuento,
        BigDecimal impuesto,
        BigDecimal total,
        String estado,
        String motivoAnulacion,
        List<DetalleResponseDto> detalles,
        List<PagoResponseDto> pagos
) {
    public record DetalleResponseDto(
            String codigo,
            String producto,
            BigDecimal precioUnitario,
            BigDecimal cantidad,
            BigDecimal descuento,
            BigDecimal subtotal
    ) { }

    public record PagoResponseDto(String metodoPago, BigDecimal monto, String referencia) { }
}
