package com.posbodega.modules.reportes.service.impl;

import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.modules.reportes.dto.ReporteVentasResponseDto;
import com.posbodega.modules.reportes.service.ReportesService;
import com.posbodega.modules.reportes.mapper.VentaReporteMapper;
import com.posbodega.modules.venta.domain.Venta;
import com.posbodega.modules.venta.repository.VentaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class ReportesServiceImpl implements ReportesService {

    private static final ZoneId BUSINESS_ZONE = ZoneId.of("America/Lima");

    private final VentaRepository repository;
    private final VentaReporteMapper mapper;

    public ReportesServiceImpl(VentaRepository repository, VentaReporteMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    @Transactional(readOnly = true)
    public ReporteVentasResponseDto ventas(
            LocalDate desde,
            LocalDate hasta,
            Long vendedorId,
            Long clienteId,
            Long metodoPagoId,
            String estado,
            Long productoId
    ) {
        if (desde != null && hasta != null && desde.isAfter(hasta)) {
            throw new ReglaNegocioException("La fecha inicial no puede ser posterior a la fecha final");
        }
        validarIdentificador(metodoPagoId, "método de pago");
        validarIdentificador(productoId, "producto");
        String estadoNormalizado = normalizarEstado(estado);
        var inicio = desde == null ? null : desde.atStartOfDay(BUSINESS_ZONE).toInstant();
        var fin = hasta == null ? null : hasta.plusDays(1).atStartOfDay(BUSINESS_ZONE).toInstant();
        List<Venta> ventas = repository.buscarParaReporte(
                inicio,
                fin,
                vendedorId,
                clienteId,
                metodoPagoId,
                estadoNormalizado,
                productoId
        );
        List<ReporteVentasResponseDto.VentaReporteDto> filas = ventas.stream()
                .map(mapper::toReporte)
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
                (long) ventas.size() - completadas.size(),
                total,
                filas
        );
    }

    private static void validarIdentificador(Long identificador, String recurso) {
        if (identificador != null && identificador <= 0) {
            throw new ReglaNegocioException("El identificador del " + recurso + " debe ser positivo");
        }
    }

    private static String normalizarEstado(String estado) {
        if (estado == null || estado.isBlank()) return null;
        String normalized = estado.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("COMPLETADA", "ANULADA").contains(normalized)) {
            throw new ReglaNegocioException("El estado debe ser COMPLETADA o ANULADA");
        }
        return normalized;
    }
}
