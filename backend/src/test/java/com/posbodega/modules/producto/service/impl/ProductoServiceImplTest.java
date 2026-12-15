package com.posbodega.modules.producto.service.impl;

import com.posbodega.common.exception.RecursoNoEncontradoException;
import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.modules.categoria.domain.Categoria;
import com.posbodega.modules.categoria.repository.CategoriaRepository;
import com.posbodega.modules.inventario.repository.InventarioRepository;
import com.posbodega.modules.producto.domain.Producto;
import com.posbodega.modules.producto.domain.UnidadVenta;
import com.posbodega.modules.producto.dto.ProductoPatchDto;
import com.posbodega.modules.producto.dto.ProductoResponseDto;
import com.posbodega.modules.producto.dto.ProductoRequestDto;
import com.posbodega.modules.producto.mapper.ProductoMapper;
import com.posbodega.modules.producto.repository.ProductoRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Optional;
import com.posbodega.modules.inventario.domain.Inventario;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.any;

class ProductoServiceImplTest {

    private ProductoRepository repository;
    private CategoriaRepository categoriaRepository;
    private InventarioRepository inventarioRepository;
    private ProductoMapper mapper;
    private ProductoServiceImpl service;

    @BeforeEach
    void setUp() {
        repository = mock(ProductoRepository.class);
        mapper = mock(ProductoMapper.class);
        categoriaRepository = mock(CategoriaRepository.class);
        inventarioRepository = mock(InventarioRepository.class);
        service = new ProductoServiceImpl(
                repository,
                categoriaRepository,
                inventarioRepository,
                mapper
        );
    }

    @Test
    void returnsActiveProductMatchingScannedBarcode() {
        Producto product = new Producto();
        product.setCodigoBarras("7501234567890");
        ProductoResponseDto expected = new ProductoResponseDto(
                4L, "BOD-004", "7501234567890", "Galletas", null, null,
                BigDecimal.ONE, new BigDecimal("2.50"), BigDecimal.ZERO,
                UnidadVenta.UNIDAD, 2L, "Abarrotes", true, null, null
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

    @Test
    void createsProductWithGeneratedCodeAndInitialStock() {
        Categoria categoria = new Categoria();
        categoria.setId(3L);
        Producto mapped = new Producto();
        Producto saved = new Producto();
        saved.setId(8L);
        ProductoRequestDto request = new ProductoRequestDto(
                null, "123", "Arroz", null, null, new BigDecimal("12.500"),
                BigDecimal.ONE, new BigDecimal("1.80"), BigDecimal.ZERO, UnidadVenta.UNIDAD, 3L
        );
        ProductoResponseDto expected = new ProductoResponseDto(
                8L, "BOD-001", "123", "Arroz", null, null,
                BigDecimal.ONE, new BigDecimal("1.80"), BigDecimal.ZERO,
                UnidadVenta.UNIDAD, 3L, "Abarrotes", true, null, null
        );
        when(mapper.toEntity(request)).thenReturn(mapped);
        when(categoriaRepository.findById(3L)).thenReturn(Optional.of(categoria));
        when(repository.countByActivoTrue()).thenReturn(0L);
        when(repository.existsByCodigo("BOD-001")).thenReturn(false);
        when(repository.save(mapped)).thenReturn(saved);
        when(inventarioRepository.save(any(Inventario.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(mapper.toResponse(saved)).thenReturn(expected);

        ProductoResponseDto actual = service.crear(request);

        assertSame(expected, actual);
        assertEquals("BOD-001", mapped.getCodigo());
        verify(inventarioRepository).save(any(Inventario.class));
    }

    @Test
    void rejectsInvalidImageData() {
        ProductoRequestDto request = new ProductoRequestDto(
                "BOD-1", null, "Leche", null, "https://example.test/image.png", BigDecimal.ZERO,
                BigDecimal.ONE, new BigDecimal("1.50"), BigDecimal.ZERO, UnidadVenta.UNIDAD, 1L
        );

        assertThrows(ReglaNegocioException.class, () -> service.crear(request));
    }

    @Test
    void createsWithAUniqueGeneratedCodeAndZeroInitialStock() {
        Categoria category = new Categoria();
        Producto product = new Producto();
        ProductoRequestDto request = new ProductoRequestDto(
                null, null, "Arroz", null, "data:image/png;base64,QQ==", null,
                BigDecimal.ONE, new BigDecimal("2.50"), BigDecimal.ZERO, UnidadVenta.UNIDAD, 3L
        );
        when(mapper.toEntity(request)).thenReturn(product);
        when(categoriaRepository.findById(3L)).thenReturn(Optional.of(category));
        when(repository.countByActivoTrue()).thenReturn(1L);
        when(repository.existsByCodigo("BOD-002")).thenReturn(true);
        when(repository.existsByCodigo("BOD-003")).thenReturn(false);
        when(repository.save(product)).thenReturn(product);
        when(mapper.toResponse(product)).thenReturn(new ProductoResponseDto(
                9L, "BOD-003", null, "Arroz", null, null, BigDecimal.ONE,
                new BigDecimal("2.50"), BigDecimal.ZERO, UnidadVenta.UNIDAD, 3L, null, true, null, null
        ));

        service.crear(request);

        assertEquals("BOD-003", product.getCodigo());
        var savedInventory = org.mockito.ArgumentCaptor.forClass(Inventario.class);
        verify(inventarioRepository).save(savedInventory.capture());
        assertEquals(BigDecimal.ZERO, savedInventory.getValue().getStockActual());
    }

    @Test
    void replacesAndPartiallyUpdatesAnExistingProduct() {
        Categoria category = new Categoria();
        Producto product = new Producto();
        product.setCodigo("BOD-004");
        when(repository.findById(4L)).thenReturn(Optional.of(product));
        when(categoriaRepository.findById(3L)).thenReturn(Optional.of(category));
        when(repository.save(product)).thenReturn(product);
        ProductoResponseDto response = new ProductoResponseDto(
                4L, "BOD-004", "123", "Leche", "Fresca", null,
                BigDecimal.ONE, new BigDecimal("2.50"), BigDecimal.ZERO,
                UnidadVenta.UNIDAD, 3L, null, true, null, null
        );
        when(mapper.toResponse(product)).thenReturn(response);
        ProductoRequestDto replacement = new ProductoRequestDto(
                " ", "123", "Leche", "Fresca", null, null,
                BigDecimal.ONE, new BigDecimal("2.50"), BigDecimal.ZERO, UnidadVenta.UNIDAD, 3L
        );

        assertSame(response, service.reemplazar(4L, replacement));
        assertEquals("BOD-004", product.getCodigo());
        assertSame(category, product.getCategoria());

        ProductoPatchDto patch = new ProductoPatchDto(
                null, null, null, null, null, null, null, null, null, 3L, null
        );
        assertSame(response, service.actualizarParcial(4L, patch));
        verify(mapper).update(patch, product);
        verify(repository, times(2)).save(product);
    }

    @Test
    void deactivatesProductsAndReportsMissingProductsOrCategories() {
        Producto product = new Producto();
        when(mapper.toEntity(any(ProductoRequestDto.class))).thenReturn(new Producto());
        when(repository.findById(4L)).thenReturn(Optional.of(product));
        when(repository.findById(99L)).thenReturn(Optional.empty());

        service.desactivar(4L);

        assertFalse(product.isActivo());
        assertThrows(RecursoNoEncontradoException.class, () -> service.buscarPorId(99L));
        ProductoRequestDto missingCategory = new ProductoRequestDto(
                null, null, "Leche", null, null, null, BigDecimal.ONE,
                BigDecimal.ONE, BigDecimal.ZERO, UnidadVenta.UNIDAD, 99L
        );
        assertThrows(RecursoNoEncontradoException.class, () -> service.crear(missingCategory));
    }
}
