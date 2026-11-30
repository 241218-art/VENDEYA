package com.posbodega.modules.vendedor.controller;

import com.posbodega.modules.vendedor.dto.MetodoPagoResponseDto;
import com.posbodega.modules.vendedor.dto.MetodoPagoRequestDto;
import com.posbodega.modules.vendedor.domain.MetodoPago;
import com.posbodega.modules.vendedor.repository.MetodoPagoRepository;
import com.posbodega.common.exception.RecursoNoEncontradoException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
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
public class MetodoPagoController {

    private final MetodoPagoRepository repository;

    public MetodoPagoController(MetodoPagoRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<MetodoPagoResponseDto> listar() {
        return repository.findByActivoTrueOrderByNombreAsc().stream()
                .map(MetodoPagoController::toResponse)
                .toList();
    }

    @GetMapping("/admin")
    public List<MetodoPagoResponseDto> listarAdministracion() {
        return repository.findAllByOrderByNombreAsc().stream()
                .map(MetodoPagoController::toResponse)
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MetodoPagoResponseDto crear(@Valid @RequestBody MetodoPagoRequestDto request) {
        MetodoPago metodo = new MetodoPago();
        metodo.setNombre(request.nombre().trim());
        metodo.setRequiereReferencia(request.requiereReferencia());
        return toResponse(repository.save(metodo));
    }

    @PutMapping("/{id}")
    public MetodoPagoResponseDto actualizar(
            @PathVariable Long id,
            @Valid @RequestBody MetodoPagoRequestDto request
    ) {
        MetodoPago metodo = obtener(id);
        metodo.setNombre(request.nombre().trim());
        metodo.setRequiereReferencia(request.requiereReferencia());
        return toResponse(repository.save(metodo));
    }

    @PatchMapping("/{id}/estado")
    public MetodoPagoResponseDto cambiarEstado(
            @PathVariable Long id,
            @Valid @RequestBody EstadoMetodoPagoRequest request
    ) {
        MetodoPago metodo = obtener(id);
        metodo.setActivo(request.activo());
        return toResponse(repository.save(metodo));
    }

    private MetodoPago obtener(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Método de pago", id));
    }

    private static MetodoPagoResponseDto toResponse(MetodoPago metodo) {
        return new MetodoPagoResponseDto(
                metodo.getId(),
                metodo.getNombre(),
                metodo.isRequiereReferencia(),
                metodo.isActivo()
        );
    }

    public record EstadoMetodoPagoRequest(@NotNull Boolean activo) { }
}
