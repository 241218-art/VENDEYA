package com.posbodega.modules.producto.controller;

import com.posbodega.modules.producto.dto.ProductoPatchDto;
import com.posbodega.modules.producto.dto.ProductoRequestDto;
import com.posbodega.modules.producto.dto.ProductoResponseDto;
import com.posbodega.modules.producto.service.ProductoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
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
public class ProductoController {

    private final ProductoService service;

    public ProductoController(ProductoService service) {
        this.service = service;
    }

    @GetMapping
    public List<ProductoResponseDto> listar() {
        return service.listar();
    }

    @GetMapping("/{id}")
    public ProductoResponseDto buscarPorId(@PathVariable Long id) {
        return service.buscarPorId(id);
    }

    @GetMapping("/codigo-barras")
    public ProductoResponseDto buscarPorCodigoBarras(@RequestParam String codigoBarras) {
        return service.buscarPorCodigoBarras(codigoBarras);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProductoResponseDto crear(@Valid @RequestBody ProductoRequestDto request) {
        return service.crear(request);
    }

    @PutMapping("/{id}")
    public ProductoResponseDto reemplazar(
            @PathVariable Long id,
            @Valid @RequestBody ProductoRequestDto request
    ) {
        return service.reemplazar(id, request);
    }

    @PatchMapping("/{id}")
    public ProductoResponseDto actualizarParcial(
            @PathVariable Long id,
            @Valid @RequestBody ProductoPatchDto patch
    ) {
        return service.actualizarParcial(id, patch);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desactivar(@PathVariable Long id) {
        service.desactivar(id);
    }
}
