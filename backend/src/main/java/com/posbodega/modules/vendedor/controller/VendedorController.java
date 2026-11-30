package com.posbodega.modules.vendedor.controller;

import com.posbodega.modules.vendedor.domain.Vendedor;
import com.posbodega.modules.vendedor.dto.VendedorRequestDto;
import com.posbodega.modules.vendedor.dto.VendedorResponseDto;
import com.posbodega.modules.vendedor.repository.VendedorRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/vendedores")
public class VendedorController {

    private final VendedorRepository repository;

    public VendedorController(VendedorRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<VendedorResponseDto> listar() {
        return repository.findAll().stream()
                .map(VendedorController::toResponse)
                .toList();
    }

    @GetMapping("/me")
    public VendedorResponseDto actual(@AuthenticationPrincipal Jwt jwt) {
        Vendedor vendedor = repository.findByIdentidadKeycloak(jwt.getSubject())
                .orElseThrow(() -> new com.posbodega.common.exception.RecursoNoEncontradoException(
                        "Vendedor asociado a la identidad", 0L
                ));
        return toResponse(vendedor);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public VendedorResponseDto crear(@Valid @RequestBody VendedorRequestDto request) {
        Vendedor vendedor = new Vendedor();
        vendedor.setIdentidadKeycloak(request.identidadKeycloak());
        vendedor.setNombres(request.nombres());
        vendedor.setApellidos(request.apellidos());
        vendedor.setCorreo(request.correo());
        return toResponse(repository.save(vendedor));
    }

    @PatchMapping("/{id}/estado")
    public VendedorResponseDto cambiarEstado(
            @PathVariable Long id,
            @Valid @RequestBody EstadoVendedorRequest request
    ) {
        Vendedor vendedor = repository.findById(id)
                .orElseThrow(() -> new com.posbodega.common.exception.RecursoNoEncontradoException("Vendedor", id));
        vendedor.setActivo(request.activo());
        return toResponse(repository.save(vendedor));
    }

    private static VendedorResponseDto toResponse(Vendedor vendedor) {
        return new VendedorResponseDto(
                vendedor.getId(),
                vendedor.getIdentidadKeycloak(),
                vendedor.getNombres(),
                vendedor.getApellidos(),
                vendedor.getCorreo(),
                vendedor.isActivo(),
                vendedor.getCreadoEn()
        );
    }

    public record EstadoVendedorRequest(@NotNull Boolean activo) { }
}
