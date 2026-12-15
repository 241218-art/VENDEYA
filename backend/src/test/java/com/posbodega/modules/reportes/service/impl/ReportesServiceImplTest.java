package com.posbodega.modules.reportes.service.impl;

import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.modules.cliente.domain.Cliente;
import com.posbodega.modules.reportes.dto.ReporteVentasResponseDto;
import com.posbodega.modules.reportes.mapper.VentaReporteMapper;
import com.posbodega.modules.venta.domain.Venta;
import com.posbodega.modules.venta.repository.VentaRepository;
import com.posbodega.modules.vendedor.domain.Vendedor;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ReportesServiceImplTest {

    private static final ZoneId BUSINESS_ZONE = ZoneId.of("America/Lima");

    private VentaRepository repository;
    private VentaReporteMapper mapper;
    private ReportesServiceImpl service;

    @BeforeEach
    void setUp() {
        repository = mock(VentaRepository.class);
        mapper = mock(VentaReporteMapper.class);
        service = new ReportesServiceImpl(repository, mapper);
    }

    @Test
    void ventasAplicaFiltrosYDevuelveVendedorYClienteEnCadaFila() {
        LocalDate desde = LocalDate.of(2026, 11, 1);
        LocalDate hasta = LocalDate.of(2026, 11, 30);
        Instant desdeInclusivo = desde.atStartOfDay(BUSINESS_ZONE).toInstant();
        Instant hastaExclusivo = hasta.plusDays(1).atStartOfDay(BUSINESS_ZONE).toInstant();
        Venta venta = ventaDePrueba();
        when(mapper.toReporte(venta)).thenReturn(new ReporteVentasResponseDto.VentaReporteDto(
                21L,
                "VTA-TEST-21",
                venta.getFechaVenta(),
                7L,
                "Vendedor Prueba",
                12L,
                "Cliente Prueba",
                new BigDecimal("25.00"),
                "COMPLETADA"
        ));
        when(repository.buscarParaReporte(desdeInclusivo, hastaExclusivo, 7L, 12L, 4L, "COMPLETADA", 19L))
                .thenReturn(List.of(venta));

        ReporteVentasResponseDto response = service.ventas(desde, hasta, 7L, 12L, 4L, "completada", 19L);

        assertEquals(1, response.cantidadCompletadas());
        assertEquals(new BigDecimal("25.00"), response.totalIngresos());
        assertEquals(7L, response.ventas().get(0).vendedorId());
        assertEquals("Vendedor Prueba", response.ventas().get(0).vendedor());
        assertEquals(12L, response.ventas().get(0).clienteId());
        assertEquals("Cliente Prueba", response.ventas().get(0).cliente());
        verify(repository).buscarParaReporte(desdeInclusivo, hastaExclusivo, 7L, 12L, 4L, "COMPLETADA", 19L);
    }

    @Test
    void ventasPermiteOmitirTodosLosFiltros() {
        when(repository.buscarParaReporte(null, null, null, null, null, null, null)).thenReturn(List.of());

        ReporteVentasResponseDto response = service.ventas(null, null, null, null, null, null, null);

        assertNull(response.desde());
        assertNull(response.hasta());
        assertEquals(0, response.cantidadCompletadas());
        assertEquals(0, response.cantidadAnuladas());
        verify(repository).buscarParaReporte(null, null, null, null, null, null, null);
    }

    @Test
    void ventasRechazaUnRangoDeFechasInvertido() {
        LocalDate desde = LocalDate.of(2026, 11, 30);
        LocalDate hasta = LocalDate.of(2026, 11, 1);

        assertThrows(ReglaNegocioException.class, () -> service.ventas(desde, hasta, null, null, null, null, null));

        verify(repository, never()).buscarParaReporte(null, null, null, null, null, null, null);
    }

    @Test
    void ventasRechazaEstadoDesconocidoAntesDeConsultar() {
        assertThrows(
                ReglaNegocioException.class,
                () -> service.ventas(null, null, null, null, null, "PENDIENTE", null)
        );
        verify(repository, never()).buscarParaReporte(null, null, null, null, null, null, null);
    }

    private static Venta ventaDePrueba() {
        Vendedor vendedor = new Vendedor();
        ReflectionTestUtils.setField(vendedor, "id", 7L);
        vendedor.setNombres("Vendedor");
        vendedor.setApellidos("Prueba");

        Cliente cliente = new Cliente();
        ReflectionTestUtils.setField(cliente, "id", 12L);
        cliente.setNombre("Cliente Prueba");

        Venta venta = new Venta();
        ReflectionTestUtils.setField(venta, "id", 21L);
        venta.setNumeroComprobante("VTA-TEST-21");
        venta.setFechaVenta(Instant.parse("2026-11-15T10:00:00Z"));
        venta.setVendedor(vendedor);
        venta.setCliente(cliente);
        venta.setTotal(new BigDecimal("25.00"));
        venta.setEstado("COMPLETADA");
        return venta;
    }
}
