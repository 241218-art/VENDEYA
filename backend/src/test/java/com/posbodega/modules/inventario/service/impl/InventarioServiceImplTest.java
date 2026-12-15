package com.posbodega.modules.inventario.service.impl;

import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.common.security.UsuarioActualService;
import com.posbodega.modules.inventario.domain.Inventario;
import com.posbodega.modules.inventario.domain.MovimientoInventario;
import com.posbodega.modules.inventario.dto.InventarioResponseDto;
import com.posbodega.modules.inventario.dto.MovimientoInventarioRequestDto;
import com.posbodega.modules.inventario.mapper.InventarioMapper;
import com.posbodega.modules.inventario.mapper.MovimientoInventarioMapper;
import com.posbodega.modules.inventario.repository.InventarioRepository;
import com.posbodega.modules.inventario.repository.MovimientoInventarioRepository;
import com.posbodega.modules.producto.domain.Producto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class InventarioServiceImplTest {

    private InventarioRepository inventarioRepository;
    private MovimientoInventarioRepository movimientoRepository;
    private InventarioMapper inventarioMapper;
    private Inventario inventario;
    private InventarioServiceImpl service;

    @BeforeEach
    void setUp() {
        inventarioRepository = mock(InventarioRepository.class);
        movimientoRepository = mock(MovimientoInventarioRepository.class);
        UsuarioActualService usuarioActualService = mock(UsuarioActualService.class);
        inventarioMapper = mock(InventarioMapper.class);
        MovimientoInventarioMapper movimientoMapper = mock(MovimientoInventarioMapper.class);
        inventario = new Inventario();
        inventario.setProducto(mock(Producto.class));
        inventario.setStockActual(new BigDecimal("10.000"));
        when(inventarioRepository.findByProductoIdForUpdate(1L)).thenReturn(Optional.of(inventario));
        when(usuarioActualService.identidadActual()).thenReturn("admin");
        when(movimientoRepository.save(any(MovimientoInventario.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        InventarioResponseDto response = mock(InventarioResponseDto.class);
        when(inventarioMapper.toResponse(inventario)).thenReturn(response);
        service = new InventarioServiceImpl(
                inventarioRepository, movimientoRepository, usuarioActualService, inventarioMapper, movimientoMapper
        );
    }

    @Test
    void adjustmentSetsFinalStockAndStoresDifferenceInHistory() {
        service.registrarMovimiento(new MovimientoInventarioRequestDto(
                1L, "AJUSTE", new BigDecimal("24"), "Conteo físico"
        ));

        assertEquals(new BigDecimal("24"), inventario.getStockActual());
        ArgumentCaptor<MovimientoInventario> saved = ArgumentCaptor.forClass(MovimientoInventario.class);
        verify(movimientoRepository).save(saved.capture());
        assertEquals("AJUSTE", saved.getValue().getTipo());
        assertEquals(new BigDecimal("14.000"), saved.getValue().getCantidad());
        assertEquals(new BigDecimal("10.000"), saved.getValue().getStockAnterior());
        assertEquals(new BigDecimal("24"), saved.getValue().getStockResultante());
    }

    @Test
    void adjustmentCanSetStockToZero() {
        service.registrarMovimiento(new MovimientoInventarioRequestDto(
                1L, "AJUSTE", BigDecimal.ZERO, "Conteo físico"
        ));

        assertEquals(BigDecimal.ZERO, inventario.getStockActual());
    }

    @Test
    void rejectsAnExitThatWouldMakeStockNegative() {
        MovimientoInventarioRequestDto request =
                new MovimientoInventarioRequestDto(1L, "SALIDA", new BigDecimal("11"), "Merma");

        assertThrows(ReglaNegocioException.class, () -> service.registrarMovimiento(request));
    }
}
