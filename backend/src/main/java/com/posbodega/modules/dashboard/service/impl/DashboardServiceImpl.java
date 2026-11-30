package com.posbodega.modules.dashboard.service.impl;

import com.posbodega.modules.dashboard.dto.DashboardResponseDto;
import com.posbodega.modules.dashboard.service.DashboardService;
import com.posbodega.common.security.UsuarioActualService;
import com.posbodega.modules.inventario.repository.InventarioRepository;
import com.posbodega.modules.producto.repository.ProductoRepository;
import com.posbodega.modules.venta.domain.Venta;
import com.posbodega.modules.venta.repository.VentaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

@Service
public class DashboardServiceImpl implements DashboardService {

    private static final ZoneId BUSINESS_ZONE = ZoneId.of("America/Lima");

    private final VentaRepository ventaRepository;
    private final ProductoRepository productoRepository;
    private final InventarioRepository inventarioRepository;
    private final UsuarioActualService usuarioActualService;

    public DashboardServiceImpl(
            VentaRepository ventaRepository,
            ProductoRepository productoRepository,
            InventarioRepository inventarioRepository,
            UsuarioActualService usuarioActualService
    ) {
        this.ventaRepository = ventaRepository;
        this.productoRepository = productoRepository;
        this.inventarioRepository = inventarioRepository;
        this.usuarioActualService = usuarioActualService;
    }

    @Override
    @Transactional(readOnly = true)
    public DashboardResponseDto obtenerResumen() {
        LocalDate hoy = LocalDate.now(BUSINESS_ZONE);
        var inicio = hoy.atStartOfDay(BUSINESS_ZONE).toInstant();
        var fin = hoy.plusDays(1).atStartOfDay(BUSINESS_ZONE).toInstant();
        Long vendedorId = usuarioActualService.esAdministrador()
                ? null
                : usuarioActualService.obtenerVendedorActual().getId();
        List<Venta> ventasRecientes = vendedorId == null
                ? ventaRepository.findTop5ByEstadoOrderByFechaVentaDesc("COMPLETADA")
                : ventaRepository.findTop5ByEstadoAndVendedor_IdOrderByFechaVentaDesc("COMPLETADA", vendedorId);
        List<DashboardResponseDto.VentaRecienteDto> recientes = ventasRecientes.stream()
                .map(DashboardServiceImpl::toRecent)
                .toList();
        return new DashboardResponseDto(
                (vendedorId == null
                        ? ventaRepository.sumCompletedBetween(inicio, fin)
                        : ventaRepository.sumCompletedBetweenForSeller(vendedorId, inicio, fin)).setScale(2),
                vendedorId == null
                        ? ventaRepository.countCompletedBetween(inicio, fin)
                        : ventaRepository.countCompletedBetweenForSeller(vendedorId, inicio, fin),
                productoRepository.countByActivoTrue(),
                inventarioRepository.countAtOrBelowMinimum(),
                recientes
        );
    }

    private static DashboardResponseDto.VentaRecienteDto toRecent(Venta venta) {
        return new DashboardResponseDto.VentaRecienteDto(
                venta.getId(),
                venta.getNumeroComprobante(),
                venta.getFechaVenta(),
                venta.getVendedor().getNombres() + " " + venta.getVendedor().getApellidos(),
                venta.getTotal(),
                venta.getEstado()
        );
    }
}
