package com.posbodega.modules.vendedor.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.modules.vendedor.domain.Vendedor;
import com.posbodega.modules.vendedor.dto.VendedorRequestDto;
import com.posbodega.modules.vendedor.dto.VendedorResponseDto;
import com.posbodega.modules.vendedor.mapper.VendedorMapper;
import com.posbodega.modules.vendedor.repository.VendedorRepository;
import com.posbodega.modules.vendedor.service.VendedorProvisioningService;
import org.springframework.dao.DataIntegrityViolationException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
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
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@RestController
@RequestMapping("/api/vendedores")
@Tag(name = "Vendedores")
public class VendedorController {

    private final VendedorRepository repository;
    private final VendedorMapper mapper;
    private final VendedorProvisioningService provisioningService;

    public VendedorController(
            VendedorRepository repository,
            VendedorMapper mapper,
            VendedorProvisioningService provisioningService
    ) {
        this.repository = repository;
        this.mapper = mapper;
        this.provisioningService = provisioningService;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "listarVendedores")
    public List<VendedorResponseDto> listar() {
        return repository.findAll().stream()
                .map(mapper::toResponse)
                .toList();
    }

    @GetMapping("/me")
    @PreAuthorize("hasAnyRole('ADMIN', 'VENDEDOR')")
    @Operation(operationId = "obtenerVendedorActual")
    @Transactional
    public VendedorResponseDto actual(@AuthenticationPrincipal Jwt jwt) {
        Vendedor vendedor = repository.findByIdentidadKeycloak(jwt.getSubject())
                .orElseGet(() -> vincularOPrepararVendedor(jwt));
        return mapper.toResponse(vendedor);
    }

    private Vendedor vincularOPrepararVendedor(Jwt jwt) {
        String correo = claimText(jwt, "email");
        if (correo.isBlank()) return crearDesdeIdentidad(jwt);

        Vendedor preRegistrado = repository.findByCorreoIgnoreCase(correo).orElse(null);
        if (preRegistrado == null) return crearDesdeIdentidad(jwt);
        if (preRegistrado.getIdentidadKeycloak() != null) {
            if (preRegistrado.getIdentidadKeycloak().equals(jwt.getSubject())) return preRegistrado;
            throw new ReglaNegocioException(
                    "El correo del usuario Keycloak ya esta asociado a otra identidad de vendedor."
            );
        }
        if (!Boolean.TRUE.equals(jwt.getClaims().get("email_verified"))) {
            throw new ReglaNegocioException(
                    "Verifica el correo de la cuenta Keycloak antes de vincularla con el vendedor registrado."
            );
        }

        preRegistrado.setIdentidadKeycloak(jwt.getSubject());
        try {
            return repository.saveAndFlush(preRegistrado);
        } catch (DataIntegrityViolationException exception) {
            return repository.findByIdentidadKeycloak(jwt.getSubject())
                    .orElseThrow(() -> exception);
        }
    }

    private Vendedor crearDesdeIdentidad(Jwt jwt) {
        String nombres = claimText(jwt, "given_name");
        String apellidos = claimText(jwt, "family_name");
        String correo = claimText(jwt, "email");
        if (nombres.isBlank() || apellidos.isBlank() || correo.isBlank()) {
            throw new ReglaNegocioException(
                    "No se pudo registrar el vendedor automáticamente: el token debe incluir nombres, apellidos y correo."
            );
        }
        if (repository.existsByCorreoIgnoreCase(correo)) {
            throw new ReglaNegocioException(
                    "No se pudo vincular el vendedor: el correo del token ya está asociado a otro vendedor."
            );
        }

        Vendedor vendedor = new Vendedor();
        vendedor.setIdentidadKeycloak(jwt.getSubject());
        vendedor.setNombres(nombres);
        vendedor.setApellidos(apellidos);
        vendedor.setCorreo(correo);
        try {
            return repository.saveAndFlush(vendedor);
        } catch (DataIntegrityViolationException exception) {
            return repository.findByIdentidadKeycloak(jwt.getSubject())
                    .orElseThrow(() -> exception);
        }
    }

    private static String claimText(Jwt jwt, String claimName) {
        Object value = jwt.getClaims().get(claimName);
        return value instanceof String text ? text.trim() : "";
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "crearVendedor")
    @ResponseStatus(HttpStatus.CREATED)
    public VendedorResponseDto crear(@Valid @RequestBody VendedorRequestDto request) {
        return provisioningService.crear(request);
    }

    @PostMapping("/{id}/invitacion")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "enviarInvitacionVendedor")
    public VendedorResponseDto enviarInvitacion(@PathVariable Long id) {
        return provisioningService.enviarInvitacion(id);
    }

    @PatchMapping("/{id}/estado")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(operationId = "cambiarEstadoVendedor")
    public VendedorResponseDto cambiarEstado(
            @PathVariable Long id,
            @Valid @RequestBody EstadoVendedorRequest request
    ) {
        Vendedor vendedor = repository.findById(id)
                .orElseThrow(() -> new com.posbodega.common.exception.RecursoNoEncontradoException("Vendedor", id));
        vendedor.setActivo(request.activo());
        return mapper.toResponse(repository.save(vendedor));
    }

    public record EstadoVendedorRequest(@NotNull Boolean activo) { }
}
