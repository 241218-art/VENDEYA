package com.posbodega.modules.producto.controller;

import com.posbodega.modules.producto.dto.EstadoSolicitudProductoRequestDto;
import com.posbodega.modules.producto.dto.SolicitudProductoRecibidaDto;
import com.posbodega.modules.producto.dto.SolicitudProductoRequestDto;
import com.posbodega.modules.producto.dto.SolicitudProductoResponseDto;
import com.posbodega.modules.producto.service.SolicitudProductoService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/productos/solicitudes")
@Tag(name = "Solicitudes de productos")
public class SolicitudProductoController {

    private final SolicitudProductoService service;

    public SolicitudProductoController(SolicitudProductoService service) {
        this.service = service;
    }

    @PostMapping
    @PreAuthorize("hasRole('VENDEDOR')")
    @Operation(operationId = "solicitarRegistroProducto")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public SolicitudProductoRecibidaDto solicitar(
            @Valid @RequestBody SolicitudProductoRequestDto request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return service.registrar(request.codigoBarras(), request.nombreSugerido(), jwt.getSubject());
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "listarSolicitudesProductoPendientes")
    public List<SolicitudProductoResponseDto> listarPendientes() {
        return service.listarPendientes();
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "cambiarEstadoSolicitudProducto")
    public SolicitudProductoResponseDto cambiarEstado(
            @PathVariable Long id,
            @Valid @RequestBody EstadoSolicitudProductoRequestDto request
    ) {
        return service.cambiarEstado(id, request.estado());
    }
}
