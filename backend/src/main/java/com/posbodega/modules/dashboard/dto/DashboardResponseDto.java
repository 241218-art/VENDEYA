package com.posbodega.modules.dashboard.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@Schema(requiredProperties = {"ventasHoy", "cantidadVentasHoy", "productosActivos", "productosStockBajo", "ventasRecientes"})
public record DashboardResponseDto(
        BigDecimal ventasHoy,
        long cantidadVentasHoy,
        long productosActivos,
        long productosStockBajo,
        List<VentaRecienteDto> ventasRecientes
) {
    @Schema(requiredProperties = {"id", "numeroComprobante", "fechaVenta", "vendedor", "total", "estado"})
    public record VentaRecienteDto(
            Long id,
            String numeroComprobante,
            Instant fechaVenta,
            String vendedor,
            BigDecimal total,
            String estado
    ) { }
}
