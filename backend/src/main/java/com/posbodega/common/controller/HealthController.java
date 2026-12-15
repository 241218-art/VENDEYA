package com.posbodega.common.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/salud")
@Tag(name = "Salud")
public class HealthController {

    @GetMapping
    @PreAuthorize("permitAll()")
    @Operation(operationId = "consultarEstadoApi", summary = "Consultar disponibilidad de la API")
    public HealthResponse consultarEstado() {
        return new HealthResponse("UP", "VendeYA");
    }

    public record HealthResponse(String estado, String aplicacion) { }
}
