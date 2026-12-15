package com.posbodega.modules.configuracion.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.posbodega.modules.configuracion.dto.ConfiguracionNegocioDto;
import com.posbodega.modules.configuracion.service.ConfiguracionNegocioService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.access.prepost.PreAuthorize;

@RestController
@RequestMapping("/api/configuracion/negocio")
@Tag(name = "Configuracion")
public class ConfiguracionNegocioController {

    private final ConfiguracionNegocioService service;

    public ConfiguracionNegocioController(ConfiguracionNegocioService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "obtenerConfiguracionNegocio")
    public ConfiguracionNegocioDto obtener() {
        return service.obtener();
    }

    @PutMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "guardarConfiguracionNegocio")
    public ConfiguracionNegocioDto actualizar(@Valid @RequestBody ConfiguracionNegocioDto request) {
        return service.actualizar(request);
    }
}
