package com.posbodega.modules.producto.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.posbodega.modules.producto.dto.ProductoPatchDto;
import com.posbodega.modules.producto.dto.ProductoRequestDto;
import com.posbodega.modules.producto.dto.ProductoResponseDto;
import com.posbodega.modules.producto.service.ProductoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/productos")
@Tag(name = "Productos")
public class ProductoController {

    private final ProductoService service;

    public ProductoController(ProductoService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'VENDEDOR')")
    @Operation(operationId = "listarProductos")
    public List<ProductoResponseDto> listar() {
        return service.listar();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'VENDEDOR')")
    @Operation(operationId = "buscarProducto")
    public ProductoResponseDto buscarPorId(@PathVariable Long id) {
        return service.buscarPorId(id);
    }

    @GetMapping("/codigo-barras")
    @PreAuthorize("hasAnyRole('ADMIN', 'VENDEDOR')")
    @Operation(operationId = "buscarProductoPorCodigoBarras")
    public ProductoResponseDto buscarPorCodigoBarras(@RequestParam String codigoBarras) {
        return service.buscarPorCodigoBarras(codigoBarras);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "crearProducto")
    @ResponseStatus(HttpStatus.CREATED)
    public ProductoResponseDto crear(@Valid @RequestBody ProductoRequestDto request) {
        return service.crear(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "actualizarProducto")
    public ProductoResponseDto reemplazar(
            @PathVariable Long id,
            @Valid @RequestBody ProductoRequestDto request
    ) {
        return service.reemplazar(id, request);
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "actualizarProductoParcial")
    public ProductoResponseDto actualizarParcial(
            @PathVariable Long id,
            @Valid @RequestBody ProductoPatchDto patch
    ) {
        return service.actualizarParcial(id, patch);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "desactivarProducto")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desactivar(@PathVariable Long id) {
        service.desactivar(id);
    }
}
