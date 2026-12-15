package com.posbodega.modules.dashboard.service.impl;

import com.posbodega.common.security.UsuarioActualService;
import com.posbodega.modules.dashboard.dto.DashboardResponseDto;
import com.posbodega.modules.dashboard.mapper.DashboardMapper;
import com.posbodega.modules.inventario.repository.InventarioRepository;
import com.posbodega.modules.producto.repository.ProductoRepository;
import com.posbodega.modules.vendedor.domain.Vendedor;
import com.posbodega.modules.venta.domain.Venta;
import com.posbodega.modules.venta.repository.VentaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class DashboardServiceImplTest {

    private VentaRepository ventaRepository;
    private ProductoRepository productoRepository;
    private InventarioRepository inventarioRepository;
    private UsuarioActualService usuarioActualService;
    private DashboardMapper dashboardMapper;
    private DashboardServiceImpl service;

    @BeforeEach
    void setUp() {
        ventaRepository = mock(VentaRepository.class);
        productoRepository = mock(ProductoRepository.class);
        inventarioRepository = mock(InventarioRepository.class);
        usuarioActualService = mock(UsuarioActualService.class);
        dashboardMapper = mock(DashboardMapper.class);
        service = new DashboardServiceImpl(
                ventaRepository,
                productoRepository,
                inventarioRepository,
                usuarioActualService,
                dashboardMapper
        );
    }

    @Test
    void summarizesAllCompletedSalesForAnAdministrator() {
        Venta sale = mock(Venta.class);
        DashboardResponseDto.VentaRecienteDto recent = new DashboardResponseDto.VentaRecienteDto(
                7L, "B001-0007", Instant.parse("2026-01-01T10:00:00Z"),
                "Ada Luz", new BigDecimal("25.00"), "COMPLETADA"
        );
        when(usuarioActualService.esAdministrador()).thenReturn(true);
        when(ventaRepository.findTop5ByEstadoOrderByFechaVentaDesc("COMPLETADA")).thenReturn(List.of(sale));
        when(dashboardMapper.toRecent(sale)).thenReturn(recent);
        when(ventaRepository.sumCompletedBetween(any(Instant.class), any(Instant.class)))
                .thenReturn(new BigDecimal("125.5"));
        when(ventaRepository.countCompletedBetween(any(Instant.class), any(Instant.class))).thenReturn(3L);
        when(productoRepository.countByActivoTrue()).thenReturn(8L);
        when(inventarioRepository.countAtOrBelowMinimum()).thenReturn(2L);

        DashboardResponseDto result = service.obtenerResumen();

        assertEquals(new BigDecimal("125.50"), result.ventasHoy());
        assertEquals(3L, result.cantidadVentasHoy());
        assertEquals(8L, result.productosActivos());
        assertEquals(2L, result.productosStockBajo());
        assertEquals(List.of(recent), result.ventasRecientes());
        verify(ventaRepository).findTop5ByEstadoOrderByFechaVentaDesc("COMPLETADA");
        verify(dashboardMapper).toRecent(sale);
    }

    @Test
    void scopesRecentAndDailyTotalsToTheCurrentSeller() {
        Vendedor seller = mock(Vendedor.class);
        when(seller.getId()).thenReturn(17L);
        when(usuarioActualService.esAdministrador()).thenReturn(false);
        when(usuarioActualService.obtenerVendedorActual()).thenReturn(seller);
        when(ventaRepository.findTop5ByEstadoAndVendedor_IdOrderByFechaVentaDesc("COMPLETADA", 17L))
                .thenReturn(List.of());
        when(ventaRepository.sumCompletedBetweenForSeller(
                org.mockito.ArgumentMatchers.eq(17L), any(Instant.class), any(Instant.class)
        )).thenReturn(BigDecimal.ZERO);
        when(ventaRepository.countCompletedBetweenForSeller(
                org.mockito.ArgumentMatchers.eq(17L), any(Instant.class), any(Instant.class)
        )).thenReturn(0L);
        when(productoRepository.countByActivoTrue()).thenReturn(5L);
        when(inventarioRepository.countAtOrBelowMinimum()).thenReturn(1L);

        DashboardResponseDto result = service.obtenerResumen();

        assertEquals(new BigDecimal("0.00"), result.ventasHoy());
        assertEquals(0L, result.cantidadVentasHoy());
        assertEquals(List.of(), result.ventasRecientes());
        assertSame(seller, usuarioActualService.obtenerVendedorActual());
        verify(ventaRepository).findTop5ByEstadoAndVendedor_IdOrderByFechaVentaDesc("COMPLETADA", 17L);
    }
}
