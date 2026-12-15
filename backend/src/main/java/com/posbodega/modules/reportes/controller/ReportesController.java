package com.posbodega.modules.reportes.controller;

import com.posbodega.modules.reportes.dto.ReporteVentasResponseDto;
import com.posbodega.modules.reportes.service.ReportesService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/reportes")
@Tag(name = "Reportes")
public class ReportesController {

    private final ReportesService service;

    public ReportesController(ReportesService service) {
        this.service = service;
    }

    @GetMapping("/ventas")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "obtenerReporteVentas")
    public ReporteVentasResponseDto ventas(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(required = false) Long vendedorId,
            @RequestParam(required = false) Long clienteId,
            @RequestParam(required = false) Long metodoPagoId,
            @RequestParam(required = false) String estado,
            @RequestParam(required = false) Long productoId
    ) {
        return service.ventas(desde, hasta, vendedorId, clienteId, metodoPagoId, estado, productoId);
    }
}
