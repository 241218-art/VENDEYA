package com.posbodega.modules.producto.service;

import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.modules.producto.domain.EstadoSolicitudProducto;
import com.posbodega.modules.producto.domain.SolicitudProducto;
import com.posbodega.modules.producto.repository.ProductoRepository;
import com.posbodega.modules.producto.repository.SolicitudProductoRepository;
import com.posbodega.modules.vendedor.domain.Vendedor;
import com.posbodega.modules.vendedor.repository.VendedorRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SolicitudProductoServiceTest {

    private SolicitudProductoRepository solicitudes;
    private ProductoRepository productos;
    private VendedorRepository vendedores;
    private SolicitudProductoService service;

    @BeforeEach
    void setUp() {
        solicitudes = mock(SolicitudProductoRepository.class);
        productos = mock(ProductoRepository.class);
        vendedores = mock(VendedorRepository.class);
        service = new SolicitudProductoService(solicitudes, productos, vendedores);
    }

    @Test
    void storesTheScannedBarcodeForTheAuthenticatedSeller() {
        Vendedor seller = mock(Vendedor.class);
        when(seller.isActivo()).thenReturn(true);
        when(productos.findByCodigoBarrasAndActivoTrue("123456")).thenReturn(Optional.empty());
        when(vendedores.findByIdentidadKeycloak("seller-sub")).thenReturn(Optional.of(seller));
        when(solicitudes.findFirstByCodigoBarrasAndEstadoOrderByCreadoEnAsc(
                "123456", EstadoSolicitudProducto.PENDIENTE
        )).thenReturn(Optional.empty());
        when(solicitudes.save(any(SolicitudProducto.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var result = service.registrar(" 123456 ", null, "seller-sub");

        assertEquals("123456", result.codigoBarras());
        assertEquals(EstadoSolicitudProducto.PENDIENTE, result.estado());
        assertFalse(result.yaExistia());
        verify(solicitudes).save(any(SolicitudProducto.class));
    }

    @Test
    void doesNotCreateDuplicatePendingRequestsForTheSameBarcode() {
        Vendedor seller = mock(Vendedor.class);
        when(seller.isActivo()).thenReturn(true);
        when(productos.findByCodigoBarrasAndActivoTrue("123456")).thenReturn(Optional.empty());
        when(vendedores.findByIdentidadKeycloak("seller-sub")).thenReturn(Optional.of(seller));
        when(solicitudes.findFirstByCodigoBarrasAndEstadoOrderByCreadoEnAsc(
                "123456", EstadoSolicitudProducto.PENDIENTE
        )).thenReturn(Optional.of(new SolicitudProducto()));

        var result = service.registrar("123456", null, "seller-sub");

        assertTrue(result.yaExistia());
        verify(solicitudes, never()).save(any(SolicitudProducto.class));
    }

    @Test
    void refusesRequestsForProductsThatAreAlreadyRegistered() {
        when(productos.findByCodigoBarrasAndActivoTrue("123456"))
                .thenReturn(Optional.of(new com.posbodega.modules.producto.domain.Producto()));

        assertThrows(ReglaNegocioException.class, () -> service.registrar("123456", null, "seller-sub"));
        verify(vendedores, never()).findByIdentidadKeycloak("seller-sub");
        verify(solicitudes, never()).save(any(SolicitudProducto.class));
    }

    @Test
    void storesANameBasedRequestWhenThereIsNoBarcode() {
        Vendedor seller = mock(Vendedor.class);
        when(seller.isActivo()).thenReturn(true);
        when(vendedores.findByIdentidadKeycloak("seller-sub")).thenReturn(Optional.of(seller));
        when(solicitudes.findFirstByNombreSugeridoIgnoreCaseAndEstadoOrderByCreadoEnAsc(
                "Papa", EstadoSolicitudProducto.PENDIENTE
        )).thenReturn(Optional.empty());
        when(solicitudes.save(any(SolicitudProducto.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var result = service.registrar(null, " Papa ", "seller-sub");

        assertEquals("Papa", result.nombreSugerido());
        assertFalse(result.yaExistia());
        verify(solicitudes).save(any(SolicitudProducto.class));
    }
}
