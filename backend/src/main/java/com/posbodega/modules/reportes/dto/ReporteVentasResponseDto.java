package com.posbodega.modules.reportes.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record ReporteVentasResponseDto(
        LocalDate desde,
        LocalDate hasta,
        long cantidadCompletadas,
        long cantidadAnuladas,
        BigDecimal totalIngresos,
        List<VentaReporteDto> ventas
) {
    public record VentaReporteDto(
            Long id,
            String numeroComprobante,
            Instant fechaVenta,
            String vendedor,
            BigDecimal total,
            String estado
    ) { }
}
