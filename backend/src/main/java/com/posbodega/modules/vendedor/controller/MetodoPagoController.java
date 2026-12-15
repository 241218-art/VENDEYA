package com.posbodega.modules.vendedor.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.posbodega.modules.vendedor.dto.MetodoPagoResponseDto;
import com.posbodega.modules.vendedor.dto.MetodoPagoRequestDto;
import com.posbodega.modules.vendedor.domain.MetodoPago;
import com.posbodega.modules.vendedor.domain.ModoReferencia;
import com.posbodega.modules.vendedor.mapper.MetodoPagoMapper;
import com.posbodega.modules.vendedor.repository.MetodoPagoRepository;
import com.posbodega.modules.vendedor.validation.MetodoPagoQrImage;
import com.posbodega.common.exception.RecursoNoEncontradoException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/metodos-pago")
@Tag(name = "MetodosPago")
public class MetodoPagoController {

    private final MetodoPagoRepository repository;
    private final MetodoPagoMapper mapper;

    public MetodoPagoController(MetodoPagoRepository repository, MetodoPagoMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'VENDEDOR')")
    @Operation(operationId = "listarMetodosPago")
    public List<MetodoPagoResponseDto> listar() {
        return repository.findByActivoTrueOrderByNombreAsc().stream()
                .map(mapper::toResponse)
                .toList();
    }

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "listarTodosMetodosPago")
    public List<MetodoPagoResponseDto> listarAdministracion() {
        return repository.findAllByOrderByNombreAsc().stream()
                .map(mapper::toResponse)
                .toList();
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "crearMetodoPago")
    @ResponseStatus(HttpStatus.CREATED)
    public MetodoPagoResponseDto crear(@Valid @RequestBody MetodoPagoRequestDto request) {
        MetodoPago metodo = mapper.toEntity(request);
        metodo.setNombre(metodo.getNombre().trim());
        metodo.setModoReferencia(request.modoReferenciaEfectivo());
        metodo.setActivo(request.activo() == null || request.activo());
        metodo.setImagenQr(MetodoPagoQrImage.normalize(request.imagenQr()));
        return mapper.toResponse(repository.save(metodo));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "actualizarMetodoPago")
    public MetodoPagoResponseDto actualizar(
            @PathVariable Long id,
            @Valid @RequestBody MetodoPagoRequestDto request
    ) {
        MetodoPago metodo = obtener(id);
        String imagenQrActual = metodo.getImagenQr();
        ModoReferencia modoReferenciaActual = metodo.getModoReferencia();
        mapper.update(request, metodo);
        metodo.setNombre(metodo.getNombre().trim());
        if (request.modoReferencia() != null || request.requiereReferencia() != null) {
            metodo.setModoReferencia(request.modoReferenciaEfectivo());
        } else metodo.setModoReferencia(modoReferenciaActual);
        if (request.activo() != null) metodo.setActivo(request.activo());
        metodo.setImagenQr(request.imagenQr() == null
                ? imagenQrActual
                : MetodoPagoQrImage.normalize(request.imagenQr()));
        return mapper.toResponse(repository.save(metodo));
    }

    @PatchMapping("/{id}/estado")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "cambiarEstadoMetodoPago")
    public MetodoPagoResponseDto cambiarEstado(
            @PathVariable Long id,
            @Valid @RequestBody EstadoMetodoPagoRequest request
    ) {
        MetodoPago metodo = obtener(id);
        metodo.setActivo(request.activo());
        return mapper.toResponse(repository.save(metodo));
    }

    private MetodoPago obtener(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Método de pago", id));
    }

    public record EstadoMetodoPagoRequest(@NotNull Boolean activo) { }
}
