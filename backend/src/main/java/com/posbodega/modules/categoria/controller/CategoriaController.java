package com.posbodega.modules.categoria.controller;

import com.posbodega.modules.categoria.dto.CategoriaPatchDto;
import com.posbodega.modules.categoria.dto.CategoriaRequestDto;
import com.posbodega.modules.categoria.dto.CategoriaResponseDto;
import com.posbodega.modules.categoria.service.CategoriaService;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/categorias")
public class CategoriaController {

    private final CategoriaService service;

    public CategoriaController(CategoriaService service) {
        this.service = service;
    }

    @GetMapping
    public List<CategoriaResponseDto> listar() {
        return service.listar();
    }

    @GetMapping("/{id}")
    public CategoriaResponseDto buscarPorId(@PathVariable Long id) {
        return service.buscarPorId(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CategoriaResponseDto crear(@Valid @RequestBody CategoriaRequestDto request) {
        return service.crear(request);
    }

    @PutMapping("/{id}")
    public CategoriaResponseDto reemplazar(
            @PathVariable Long id,
            @Valid @RequestBody CategoriaRequestDto request
    ) {
        return service.reemplazar(id, request);
    }

    @PatchMapping("/{id}")
    public CategoriaResponseDto actualizarParcial(
            @PathVariable Long id,
            @Valid @RequestBody CategoriaPatchDto patch
    ) {
        return service.actualizarParcial(id, patch);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desactivar(@PathVariable Long id) {
        service.desactivar(id);
    }
}
