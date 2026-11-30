package com.posbodega.modules.configuracion.controller;

import com.posbodega.modules.configuracion.dto.ConfiguracionNegocioDto;
import com.posbodega.modules.configuracion.service.ConfiguracionNegocioService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/configuracion/negocio")
public class ConfiguracionNegocioController {

    private final ConfiguracionNegocioService service;

    public ConfiguracionNegocioController(ConfiguracionNegocioService service) {
        this.service = service;
    }

    @GetMapping
    public ConfiguracionNegocioDto obtener() {
        return service.obtener();
    }

    @PutMapping
    public ConfiguracionNegocioDto actualizar(@Valid @RequestBody ConfiguracionNegocioDto request) {
        return service.actualizar(request);
    }
}
