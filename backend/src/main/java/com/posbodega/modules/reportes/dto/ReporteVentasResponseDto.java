package com.posbodega.modules.reportes.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Schema(requiredProperties = {"cantidadCompletadas", "cantidadAnuladas", "totalIngresos", "ventas"})
public record ReporteVentasResponseDto(
        LocalDate desde,
        LocalDate hasta,
        long cantidadCompletadas,
        long cantidadAnuladas,
        BigDecimal totalIngresos,
        List<VentaReporteDto> ventas
) {
    @Schema(requiredProperties = {"id", "numeroComprobante", "fechaVenta", "vendedor", "total", "estado"})
    public record VentaReporteDto(
            Long id,
            String numeroComprobante,
            Instant fechaVenta,
            Long vendedorId,
            String vendedor,
            Long clienteId,
            String cliente,
            BigDecimal total,
            String estado
    ) { }
}
