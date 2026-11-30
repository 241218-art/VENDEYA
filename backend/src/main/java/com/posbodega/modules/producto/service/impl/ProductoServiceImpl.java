package com.posbodega.modules.producto.service.impl;

import com.posbodega.common.exception.RecursoNoEncontradoException;
import com.posbodega.modules.categoria.domain.Categoria;
import com.posbodega.modules.categoria.repository.CategoriaRepository;
import com.posbodega.modules.inventario.domain.Inventario;
import com.posbodega.modules.inventario.repository.InventarioRepository;
import com.posbodega.modules.producto.domain.Producto;
import com.posbodega.modules.producto.dto.ProductoPatchDto;
import com.posbodega.modules.producto.dto.ProductoRequestDto;
import com.posbodega.modules.producto.dto.ProductoResponseDto;
import com.posbodega.modules.producto.mapper.ProductoMapper;
import com.posbodega.modules.producto.repository.ProductoRepository;
import com.posbodega.modules.producto.service.ProductoService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class ProductoServiceImpl implements ProductoService {

    private final ProductoRepository repository;
    private final CategoriaRepository categoriaRepository;
    private final InventarioRepository inventarioRepository;
    private final ProductoMapper mapper;

    public ProductoServiceImpl(
            ProductoRepository repository,
            CategoriaRepository categoriaRepository,
            InventarioRepository inventarioRepository,
            ProductoMapper mapper
    ) {
        this.repository = repository;
        this.categoriaRepository = categoriaRepository;
        this.inventarioRepository = inventarioRepository;
        this.mapper = mapper;
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProductoResponseDto> listar() {
        return repository.findAll().stream().map(mapper::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ProductoResponseDto buscarPorId(Long id) {
        return mapper.toResponse(obtener(id));
    }

    @Override
    @Transactional(readOnly = true)
    public ProductoResponseDto buscarPorCodigoBarras(String codigoBarras) {
        String codigo = codigoBarras.trim();
        Producto producto = repository.findByCodigoBarrasAndActivoTrue(codigo)
                .orElseThrow(() -> new RecursoNoEncontradoException(
                        "No existe un producto activo con el código de barras: " + codigo
                ));
        return mapper.toResponse(producto);
    }

    @Override
    public ProductoResponseDto crear(ProductoRequestDto request) {
        Producto producto = mapper.toEntity(request);
        producto.setCategoria(obtenerCategoria(request.categoriaId()));
        Producto guardado = repository.save(producto);
        Inventario inventario = new Inventario();
        inventario.setProducto(guardado);
        inventario.setStockActual(java.math.BigDecimal.ZERO);
        inventarioRepository.save(inventario);
        return mapper.toResponse(guardado);
    }

    @Override
    public ProductoResponseDto reemplazar(Long id, ProductoRequestDto request) {
        Producto producto = obtener(id);
        producto.setCodigo(request.codigo());
        producto.setCodigoBarras(request.codigoBarras());
        producto.setNombre(request.nombre());
        producto.setDescripcion(request.descripcion());
        producto.setPrecioCompra(request.precioCompra());
        producto.setPrecioVenta(request.precioVenta());
        producto.setStockMinimo(request.stockMinimo());
        producto.setCategoria(obtenerCategoria(request.categoriaId()));
        return mapper.toResponse(repository.save(producto));
    }

    @Override
    public ProductoResponseDto actualizarParcial(Long id, ProductoPatchDto patch) {
        Producto producto = obtener(id);
        mapper.update(patch, producto);
        if (patch.categoriaId() != null) {
            producto.setCategoria(obtenerCategoria(patch.categoriaId()));
        }
        return mapper.toResponse(repository.save(producto));
    }

    @Override
    public void desactivar(Long id) {
        Producto producto = obtener(id);
        producto.setActivo(false);
        repository.save(producto);
    }

    private Producto obtener(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Producto", id));
    }

    private Categoria obtenerCategoria(Long id) {
        return categoriaRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Categoría", id));
    }
}
