package com.posbodega.modules.inventario.controller;

import com.posbodega.modules.inventario.dto.InventarioResponseDto;
import com.posbodega.modules.inventario.dto.MovimientoInventarioRequestDto;
import com.posbodega.modules.inventario.dto.MovimientoInventarioResponseDto;
import com.posbodega.modules.inventario.service.InventarioService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/inventario")
public class InventarioController {

    private final InventarioService service;

    public InventarioController(InventarioService service) {
        this.service = service;
    }

    @GetMapping
    public List<InventarioResponseDto> listar() {
        return service.listar();
    }

    @GetMapping("/movimientos")
    public List<MovimientoInventarioResponseDto> listarMovimientos() {
        return service.listarMovimientos();
    }

    @PostMapping("/movimientos")
    public InventarioResponseDto registrarMovimiento(
            @Valid @RequestBody MovimientoInventarioRequestDto request
    ) {
        return service.registrarMovimiento(request);
    }
}
