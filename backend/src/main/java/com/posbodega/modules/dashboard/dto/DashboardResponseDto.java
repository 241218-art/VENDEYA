package com.posbodega.modules.dashboard.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record DashboardResponseDto(
        BigDecimal ventasHoy,
        long cantidadVentasHoy,
        long productosActivos,
        long productosStockBajo,
        List<VentaRecienteDto> ventasRecientes
) {
    public record VentaRecienteDto(
            Long id,
            String numeroComprobante,
            Instant fechaVenta,
            String vendedor,
            BigDecimal total,
            String estado
    ) { }
}
