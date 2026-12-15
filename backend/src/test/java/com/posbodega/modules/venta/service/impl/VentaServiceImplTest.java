package com.posbodega.modules.venta.service.impl;

import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.common.security.UsuarioActualService;
import com.posbodega.modules.cliente.domain.Cliente;
import com.posbodega.modules.cliente.repository.ClienteRepository;
import com.posbodega.modules.inventario.domain.Inventario;
import com.posbodega.modules.inventario.domain.MovimientoInventario;
import com.posbodega.modules.inventario.repository.InventarioRepository;
import com.posbodega.modules.inventario.repository.MovimientoInventarioRepository;
import com.posbodega.modules.producto.domain.Producto;
import com.posbodega.modules.producto.repository.ProductoRepository;
import com.posbodega.modules.venta.domain.DetalleVenta;
import com.posbodega.modules.venta.dto.AnularVentaRequestDto;
import com.posbodega.modules.venta.dto.VentaRequestDto;
import com.posbodega.modules.venta.dto.VentaResponseDto;
import com.posbodega.modules.venta.domain.Venta;
import com.posbodega.modules.venta.mapper.VentaMapper;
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
import org.mapstruct.factory.Mappers;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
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
    private ClienteRepository clienteRepository;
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
        clienteRepository = mock(ClienteRepository.class);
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
                clienteRepository,
                metodoPagoRepository,
                usuarioActualService,
                Mappers.getMapper(VentaMapper.class)
        );

        Vendedor vendedor = new Vendedor();
        vendedor.setActivo(true);
        when(vendedorRepository.findById(7L)).thenReturn(Optional.of(vendedor));

        Cliente clienteGeneral = new Cliente();
        clienteGeneral.setNombre("Consumidor final");
        clienteGeneral.setConsumidorFinal(true);
        when(clienteRepository.findFirstByConsumidorFinalTrue()).thenReturn(Optional.of(clienteGeneral));

        Producto producto = new Producto();
        producto.setId(3L);
        producto.setCodigo("AGUA-01");
        producto.setNombre("Agua");
        producto.setPrecioVenta(new BigDecimal("2.00"));
        producto.setPrecioCompra(new BigDecimal("1.20"));
        producto.setActivo(true);
        when(productoRepository.findById(3L)).thenReturn(Optional.of(producto));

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
    void calculatesTotalsOnServerAndDecreasesInventory() {
        inventario.setStockActual(new BigDecimal("3.000"));
        MetodoPago metodoPago = new MetodoPago();
        metodoPago.setActivo(true);
        metodoPago.setNombre("Efectivo");
        when(metodoPagoRepository.findById(1L)).thenReturn(Optional.of(metodoPago));
        when(usuarioActualService.esAdministrador()).thenReturn(true);
        when(usuarioActualService.identidadActual()).thenReturn("admin-subject");

        AtomicReference<Venta> persistedVenta = new AtomicReference<>();
        AtomicReference<DetalleVenta> persistedDetail = new AtomicReference<>();
        when(ventaRepository.saveAndFlush(org.mockito.ArgumentMatchers.any(Venta.class)))
                .thenAnswer(invocation -> {
                    Venta venta = invocation.getArgument(0);
                    ReflectionTestUtils.setField(venta, "id", 42L);
                    persistedVenta.set(venta);
                    return venta;
                });
        when(ventaRepository.findById(42L)).thenAnswer(invocation -> Optional.of(persistedVenta.get()));
        when(detalleRepository.save(org.mockito.ArgumentMatchers.any(DetalleVenta.class)))
                .thenAnswer(invocation -> {
                    DetalleVenta detalle = invocation.getArgument(0);
                    persistedDetail.set(detalle);
                    return detalle;
                });
        when(detalleRepository.findByVenta_IdOrderByIdAsc(42L))
                .thenAnswer(invocation -> persistedDetail.get() == null
                        ? List.of()
                        : List.of(persistedDetail.get()));

        VentaResponseDto response = service.crear(request(
                new BigDecimal("2.000"),
                new BigDecimal("1.00"),
                new BigDecimal("3.54")
        ));

        assertEquals(new BigDecimal("4.00"), response.subtotal());
        assertEquals(new BigDecimal("1.00"), response.descuento());
        assertEquals(new BigDecimal("0.54"), response.impuesto());
        assertEquals(new BigDecimal("3.54"), response.total());
        assertEquals(new BigDecimal("1.60"), response.ganancia());
        assertEquals("Consumidor final", response.cliente());
        assertEquals(new BigDecimal("1.000"), inventario.getStockActual());
        verify(detalleRepository).save(org.mockito.ArgumentMatchers.any());
        verify(pagoRepository).save(org.mockito.ArgumentMatchers.any());
        verify(movimientoRepository).save(org.mockito.ArgumentMatchers.any());
    }

    @Test
    void cancellationRestoresStockAndCannotBeAppliedTwice() {
        Producto producto = new Producto();
        producto.setId(3L);
        producto.setCodigo("AGUA-01");
        producto.setNombre("Agua");
        producto.setActivo(true);
        when(productoRepository.findById(3L)).thenReturn(Optional.of(producto));

        inventario.setProducto(producto);
        inventario.setStockActual(new BigDecimal("1.000"));
        DetalleVenta detalle = new DetalleVenta();
        detalle.setProducto(producto);
        detalle.setCodigoProducto("AGUA-01");
        detalle.setNombreProducto("Agua");
        detalle.setCantidad(new BigDecimal("2.000"));
        detalle.setPrecioUnitario(new BigDecimal("2.00"));
        detalle.setCostoUnitario(new BigDecimal("1.20"));
        detalle.setDescuento(BigDecimal.ZERO);
        detalle.setSubtotal(new BigDecimal("4.00"));

        Vendedor vendedor = new Vendedor();
        vendedor.setNombres("Hugo");
        vendedor.setApellidos("Zuniga");
        Cliente cliente = new Cliente();
        cliente.setNombre("Consumidor final");
        Venta venta = new Venta();
        ReflectionTestUtils.setField(venta, "id", 42L);
        venta.setNumeroComprobante("VTA-TEST-42");
        venta.setVendedor(vendedor);
        venta.setCliente(cliente);
        venta.setSubtotal(new BigDecimal("4.00"));
        venta.setDescuento(BigDecimal.ZERO);
        venta.setImpuesto(BigDecimal.ZERO);
        venta.setTotal(new BigDecimal("4.00"));
        when(ventaRepository.findByIdForUpdate(42L)).thenReturn(Optional.of(venta));
        when(ventaRepository.findById(42L)).thenReturn(Optional.of(venta));
        when(detalleRepository.findByVenta_IdOrderByIdAsc(42L)).thenReturn(List.of(detalle));

        VentaResponseDto response = service.anular(42L, new AnularVentaRequestDto("  devolución  "));

        assertEquals("ANULADA", response.estado());
        assertEquals("devolución", response.motivoAnulacion());
        assertEquals(new BigDecimal("3.000"), inventario.getStockActual());
        org.mockito.ArgumentCaptor<MovimientoInventario> movimientoCaptor =
                org.mockito.ArgumentCaptor.forClass(MovimientoInventario.class);
        verify(movimientoRepository).save(movimientoCaptor.capture());
        assertEquals("ENTRADA", movimientoCaptor.getValue().getTipo());
        assertEquals(new BigDecimal("2.000"), movimientoCaptor.getValue().getCantidad());

        AnularVentaRequestDto duplicateCancellation = new AnularVentaRequestDto("duplicada");
        assertThrows(ReglaNegocioException.class, () -> service.anular(42L, duplicateCancellation));
        assertEquals(new BigDecimal("3.000"), inventario.getStockActual());
        verify(movimientoRepository).save(any(MovimientoInventario.class));
    }

    private static VentaRequestDto request(BigDecimal cantidad, BigDecimal pago) {
        return request(cantidad, BigDecimal.ZERO, pago);
    }

    private static VentaRequestDto request(BigDecimal cantidad, BigDecimal descuento, BigDecimal pago) {
        return new VentaRequestDto(
                7L,
                null,
                descuento,
                List.of(new VentaRequestDto.LineaVentaRequestDto(3L, cantidad)),
                List.of(new VentaRequestDto.PagoVentaRequestDto(1L, pago, null))
        );
    }
}
