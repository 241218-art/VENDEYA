package com.posbodega.modules.producto.service.impl;

import com.posbodega.common.exception.RecursoNoEncontradoException;
import com.posbodega.modules.categoria.repository.CategoriaRepository;
import com.posbodega.modules.inventario.repository.InventarioRepository;
import com.posbodega.modules.producto.domain.Producto;
import com.posbodega.modules.producto.dto.ProductoResponseDto;
import com.posbodega.modules.producto.mapper.ProductoMapper;
import com.posbodega.modules.producto.repository.ProductoRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ProductoServiceImplTest {

    private ProductoRepository repository;
    private ProductoMapper mapper;
    private ProductoServiceImpl service;

    @BeforeEach
    void setUp() {
        repository = mock(ProductoRepository.class);
        mapper = mock(ProductoMapper.class);
        service = new ProductoServiceImpl(
                repository,
                mock(CategoriaRepository.class),
                mock(InventarioRepository.class),
                mapper
        );
    }

    @Test
    void returnsActiveProductMatchingScannedBarcode() {
        Producto product = new Producto();
        product.setCodigoBarras("7501234567890");
        ProductoResponseDto expected = new ProductoResponseDto(
                4L, "BOD-004", "7501234567890", "Galletas", null,
                BigDecimal.ONE, new BigDecimal("2.50"), BigDecimal.ZERO,
                2L, "Abarrotes", true, null, null
        );
        when(repository.findByCodigoBarrasAndActivoTrue("7501234567890"))
                .thenReturn(Optional.of(product));
        when(mapper.toResponse(product)).thenReturn(expected);

        ProductoResponseDto actual = service.buscarPorCodigoBarras(" 7501234567890 ");

        assertSame(expected, actual);
        verify(repository).findByCodigoBarrasAndActivoTrue("7501234567890");
    }

    @Test
    void reportsWhenBarcodeDoesNotMatchAnActiveProduct() {
        when(repository.findByCodigoBarrasAndActivoTrue("0000000000000"))
                .thenReturn(Optional.empty());

        RecursoNoEncontradoException exception = assertThrows(
                RecursoNoEncontradoException.class,
                () -> service.buscarPorCodigoBarras("0000000000000")
        );
        assertEquals(
                "No existe un producto activo con el código de barras: 0000000000000",
                exception.getMessage()
        );
        verify(repository).findByCodigoBarrasAndActivoTrue("0000000000000");
    }
}
