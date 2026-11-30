package com.posbodega.modules.reportes.service.impl;

import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.modules.reportes.dto.ReporteVentasResponseDto;
import com.posbodega.modules.reportes.service.ReportesService;
import com.posbodega.modules.venta.domain.Venta;
import com.posbodega.modules.venta.repository.VentaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

@Service
public class ReportesServiceImpl implements ReportesService {

    private static final ZoneId BUSINESS_ZONE = ZoneId.of("America/Lima");

    private final VentaRepository repository;

    public ReportesServiceImpl(VentaRepository repository) {
        this.repository = repository;
    }

    @Override
    @Transactional(readOnly = true)
    public ReporteVentasResponseDto ventas(LocalDate desde, LocalDate hasta) {
        if (desde.isAfter(hasta)) {
            throw new ReglaNegocioException("La fecha inicial no puede ser posterior a la fecha final");
        }
        var inicio = desde.atStartOfDay(BUSINESS_ZONE).toInstant();
        var fin = hasta.plusDays(1).atStartOfDay(BUSINESS_ZONE).toInstant();
        List<Venta> ventas = repository.findByFechaVentaGreaterThanEqualAndFechaVentaLessThanOrderByFechaVentaDesc(
                inicio,
                fin
        );
        List<ReporteVentasResponseDto.VentaReporteDto> filas = ventas.stream()
                .map(venta -> new ReporteVentasResponseDto.VentaReporteDto(
                        venta.getId(),
                        venta.getNumeroComprobante(),
                        venta.getFechaVenta(),
                        venta.getVendedor().getNombres() + " " + venta.getVendedor().getApellidos(),
                        venta.getTotal(),
                        venta.getEstado()
                ))
                .toList();
        List<Venta> completadas = ventas.stream()
                .filter(venta -> "COMPLETADA".equals(venta.getEstado()))
                .toList();
        BigDecimal total = completadas.stream()
                .map(Venta::getTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2);
        return new ReporteVentasResponseDto(
                desde,
                hasta,
                completadas.size(),
                ventas.size() - completadas.size(),
                total,
                filas
        );
    }
}
