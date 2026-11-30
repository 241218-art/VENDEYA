package com.posbodega.modules.venta.service.impl;

import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.common.security.UsuarioActualService;
import com.posbodega.modules.inventario.domain.Inventario;
import com.posbodega.modules.inventario.repository.InventarioRepository;
import com.posbodega.modules.inventario.repository.MovimientoInventarioRepository;
import com.posbodega.modules.producto.domain.Producto;
import com.posbodega.modules.producto.repository.ProductoRepository;
import com.posbodega.modules.venta.dto.VentaRequestDto;
import com.posbodega.modules.venta.dto.VentaResponseDto;
import com.posbodega.modules.venta.domain.Venta;
import com.posbodega.modules.venta.repository.DetalleVentaRepository;
import com.posbodega.modules.venta.repository.PagoVentaRepository;
import com.posbodega.modules.venta.repository.VentaRepository;
import com.posbodega.modules.vendedor.domain.MetodoPago;
import com.posbodega.modules.vendedor.domain.Vendedor;
import com.posbodega.modules.vendedor.repository.MetodoPagoRepository;
import com.posbodega.modules.vendedor.repository.VendedorRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class VentaServiceImplTest {

    private VentaRepository ventaRepository;
    private InventarioRepository inventarioRepository;
    private MetodoPagoRepository metodoPagoRepository;
    private ProductoRepository productoRepository;
    private VendedorRepository vendedorRepository;
    private DetalleVentaRepository detalleRepository;
    private PagoVentaRepository pagoRepository;
    private MovimientoInventarioRepository movimientoRepository;
    private UsuarioActualService usuarioActualService;
    private VentaServiceImpl service;
    private Inventario inventario;

    @BeforeEach
    void setUp() {
        ventaRepository = mock(VentaRepository.class);
        detalleRepository = mock(DetalleVentaRepository.class);
        pagoRepository = mock(PagoVentaRepository.class);
        productoRepository = mock(ProductoRepository.class);
        inventarioRepository = mock(InventarioRepository.class);
        movimientoRepository = mock(MovimientoInventarioRepository.class);
        vendedorRepository = mock(VendedorRepository.class);
        metodoPagoRepository = mock(MetodoPagoRepository.class);
        usuarioActualService = mock(UsuarioActualService.class);
        service = new VentaServiceImpl(
                ventaRepository,
                detalleRepository,
                pagoRepository,
                productoRepository,
                inventarioRepository,
                movimientoRepository,
                vendedorRepository,
                metodoPagoRepository,
                usuarioActualService
        );

        Vendedor vendedor = new Vendedor();
        vendedor.setActivo(true);
        when(vendedorRepository.findById(7L)).thenReturn(Optional.of(vendedor));

        Producto producto = new Producto();
        producto.setId(3L);
        producto.setCodigo("AGUA-01");
        producto.setNombre("Agua");
        producto.setPrecioVenta(new BigDecimal("2.00"));
        producto.setActivo(true);
        org.mockito.Mockito.when(productoRepository.findById(3L)).thenReturn(Optional.of(producto));

        inventario = new Inventario();
        inventario.setProducto(producto);
        inventario.setStockActual(new BigDecimal("1.000"));
        when(inventarioRepository.findByProductoIdForUpdate(3L)).thenReturn(Optional.of(inventario));
    }

    @Test
    void rejectsSaleThatExceedsAvailableStockBeforePersisting() {
        VentaRequestDto request = request(new BigDecimal("2.000"), new BigDecimal("4.00"));

        assertThrows(ReglaNegocioException.class, () -> service.crear(request));

        assertEquals(new BigDecimal("1.000"), inventario.getStockActual());
        verify(ventaRepository, never()).saveAndFlush(org.mockito.ArgumentMatchers.any());
    }

    @Test
    void rejectsPaymentTotalThatDoesNotMatchSaleBeforePersisting() {
        inventario.setStockActual(new BigDecimal("3.000"));
        MetodoPago metodoPago = new MetodoPago();
        metodoPago.setActivo(true);
        metodoPago.setNombre("Efectivo");
        when(metodoPagoRepository.findById(1L)).thenReturn(Optional.of(metodoPago));
        VentaRequestDto request = request(new BigDecimal("2.000"), new BigDecimal("3.00"));

        assertThrows(ReglaNegocioException.class, () -> service.crear(request));

        assertEquals(new BigDecimal("3.000"), inventario.getStockActual());
        verify(ventaRepository, never()).saveAndFlush(org.mockito.ArgumentMatchers.any());
    }

    @Test
    void completesSaleAndDecreasesInventoryAtomically() {
        inventario.setStockActual(new BigDecimal("3.000"));
        MetodoPago metodoPago = new MetodoPago();
        metodoPago.setActivo(true);
        metodoPago.setNombre("Efectivo");
        when(metodoPagoRepository.findById(1L)).thenReturn(Optional.of(metodoPago));
        when(usuarioActualService.esAdministrador()).thenReturn(true);
        when(usuarioActualService.identidadActual()).thenReturn("admin-subject");

        AtomicReference<Venta> persistedVenta = new AtomicReference<>();
        when(ventaRepository.saveAndFlush(org.mockito.ArgumentMatchers.any(Venta.class)))
                .thenAnswer(invocation -> {
                    Venta venta = invocation.getArgument(0);
                    ReflectionTestUtils.setField(venta, "id", 42L);
                    persistedVenta.set(venta);
                    return venta;
                });
        when(ventaRepository.findById(42L)).thenAnswer(invocation -> Optional.of(persistedVenta.get()));

        VentaResponseDto response = service.crear(request(new BigDecimal("2.000"), new BigDecimal("4.00")));

        assertEquals(new BigDecimal("4.00"), response.total());
        assertEquals(new BigDecimal("1.000"), inventario.getStockActual());
        verify(detalleRepository).save(org.mockito.ArgumentMatchers.any());
        verify(pagoRepository).save(org.mockito.ArgumentMatchers.any());
        verify(movimientoRepository).save(org.mockito.ArgumentMatchers.any());
    }

    private static VentaRequestDto request(BigDecimal cantidad, BigDecimal pago) {
        return new VentaRequestDto(
                7L,
                BigDecimal.ZERO,
                List.of(new VentaRequestDto.LineaVentaRequestDto(3L, cantidad)),
                List.of(new VentaRequestDto.PagoVentaRequestDto(1L, pago, null))
        );
    }
}
