package com.posbodega.modules.vendedor.service;

import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.modules.vendedor.domain.Vendedor;
import com.posbodega.modules.vendedor.dto.VendedorRequestDto;
import com.posbodega.modules.vendedor.dto.VendedorResponseDto;
import com.posbodega.modules.vendedor.mapper.VendedorMapper;
import com.posbodega.modules.vendedor.repository.VendedorRepository;
import org.springframework.dao.DataAccessException;
import com.posbodega.common.exception.RecursoNoEncontradoException;
import org.springframework.stereotype.Service;

import java.util.Locale;

@Service
public class VendedorProvisioningService {

    private final VendedorRepository repository;
    private final VendedorMapper mapper;
    private final KeycloakVendorProvisioningClient keycloak;

    public VendedorProvisioningService(
            VendedorRepository repository,
            VendedorMapper mapper,
            KeycloakVendorProvisioningClient keycloak
    ) {
        this.repository = repository;
        this.mapper = mapper;
        this.keycloak = keycloak;
    }

    public VendedorResponseDto crear(VendedorRequestDto request) {
        String correo = request.correo().trim().toLowerCase(Locale.ROOT);
        if (repository.existsByCorreoIgnoreCase(correo)) {
            throw new ReglaNegocioException("Ya existe un vendedor registrado con ese correo.");
        }

        VendedorRequestDto datosNormalizados = new VendedorRequestDto(
                request.nombres().trim(),
                request.apellidos().trim(),
                correo
        );
        String identidadKeycloak = keycloak.provisionVendor(
                datosNormalizados.nombres(),
                datosNormalizados.apellidos(),
                datosNormalizados.correo()
        );

        Vendedor vendedor = mapper.toEntity(datosNormalizados);
        vendedor.setIdentidadKeycloak(identidadKeycloak);
        try {
            return mapper.toResponse(repository.saveAndFlush(vendedor));
        } catch (DataAccessException exception) {
            keycloak.deleteUser(identidadKeycloak);
            throw exception;
        }
    }

    public VendedorResponseDto enviarInvitacion(Long vendedorId) {
        Vendedor vendedor = repository.findById(vendedorId)
                .orElseThrow(() -> new RecursoNoEncontradoException("Vendedor", vendedorId));
        if (!vendedor.isActivo()) {
            throw new ReglaNegocioException("Activa el vendedor antes de enviarle una invitación.");
        }
        if (vendedor.getIdentidadKeycloak() != null) {
            throw new ReglaNegocioException("Este vendedor ya tiene una cuenta vinculada.");
        }

        String identidadKeycloak = keycloak.provisionVendor(
                vendedor.getNombres(),
                vendedor.getApellidos(),
                vendedor.getCorreo()
        );
        vendedor.setIdentidadKeycloak(identidadKeycloak);
        try {
            return mapper.toResponse(repository.saveAndFlush(vendedor));
        } catch (DataAccessException exception) {
            keycloak.deleteUser(identidadKeycloak);
            throw exception;
        }
    }
}
