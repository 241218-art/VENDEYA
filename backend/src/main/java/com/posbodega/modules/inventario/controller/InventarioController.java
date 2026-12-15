package com.posbodega.modules.inventario.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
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
@Tag(name = "Inventario")
public class InventarioController {

    private final InventarioService service;

    public InventarioController(InventarioService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'VENDEDOR')")
    @Operation(operationId = "listarInventario")
    public List<InventarioResponseDto> listar() {
        return service.listar();
    }

    @GetMapping("/movimientos")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "listarMovimientosInventario")
    public List<MovimientoInventarioResponseDto> listarMovimientos() {
        return service.listarMovimientos();
    }

    @PostMapping("/movimientos")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "registrarMovimientoInventario")
    public InventarioResponseDto registrarMovimiento(
            @Valid @RequestBody MovimientoInventarioRequestDto request
    ) {
        return service.registrarMovimiento(request);
    }
}
