package com.posbodega.modules.vendedor.service;

import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.modules.vendedor.domain.Vendedor;
import com.posbodega.modules.vendedor.dto.VendedorRequestDto;
import com.posbodega.modules.vendedor.dto.VendedorResponseDto;
import com.posbodega.modules.vendedor.mapper.VendedorMapper;
import com.posbodega.modules.vendedor.repository.VendedorRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.mapstruct.factory.Mappers;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class VendedorProvisioningServiceTest {

    private VendedorRepository repository;
    private KeycloakVendorProvisioningClient keycloak;
    private VendedorProvisioningService service;

    @BeforeEach
    void setUp() {
        repository = mock(VendedorRepository.class);
        keycloak = mock(KeycloakVendorProvisioningClient.class);
        VendedorMapper mapper = Mappers.getMapper(VendedorMapper.class);
        service = new VendedorProvisioningService(repository, mapper, keycloak);
    }

    @Test
    void creaLaCuentaKeycloakYLaVinculaAlVendedor() {
        VendedorRequestDto request = new VendedorRequestDto(" Ada ", " Lovelace ", " ADA@example.test ");
        when(repository.existsByCorreoIgnoreCase("ada@example.test")).thenReturn(false);
        when(keycloak.provisionVendor("Ada", "Lovelace", "ada@example.test")).thenReturn("keycloak-user-id");
        when(repository.saveAndFlush(any(Vendedor.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        VendedorResponseDto result = service.crear(request);

        assertEquals("keycloak-user-id", result.identidadKeycloak());
        assertEquals("Ada", result.nombres());
        assertEquals("Lovelace", result.apellidos());
        assertEquals("ada@example.test", result.correo());
        verify(keycloak).provisionVendor("Ada", "Lovelace", "ada@example.test");
    }

    @Test
    void rechazaUnCorreoYaRegistradoAntesDeContactarKeycloak() {
        when(repository.existsByCorreoIgnoreCase("ada@example.test")).thenReturn(true);
        VendedorRequestDto request = new VendedorRequestDto("Ada", "Lovelace", "ada@example.test");

        assertThrows(ReglaNegocioException.class, () -> service.crear(request));

        verify(keycloak, never()).provisionVendor(any(), any(), any());
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void eliminaLaCuentaKeycloakSiNoSePuedeGuardarElVendedor() {
        when(repository.existsByCorreoIgnoreCase("ada@example.test")).thenReturn(false);
        when(keycloak.provisionVendor("Ada", "Lovelace", "ada@example.test")).thenReturn("keycloak-user-id");
        when(repository.saveAndFlush(any(Vendedor.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate"));
        VendedorRequestDto request = new VendedorRequestDto("Ada", "Lovelace", "ada@example.test");

        assertThrows(DataIntegrityViolationException.class, () -> service.crear(request));

        verify(keycloak).deleteUser("keycloak-user-id");
    }

    @Test
    void invitaYVinculaUnVendedorPendienteExistente() {
        Vendedor pendiente = vendedorPendiente();
        when(repository.findById(7L)).thenReturn(java.util.Optional.of(pendiente));
        when(keycloak.provisionVendor("Luis", "Roman", "luis@example.test")).thenReturn("keycloak-user-id");
        when(repository.saveAndFlush(pendiente)).thenReturn(pendiente);

        VendedorResponseDto result = service.enviarInvitacion(7L);

        assertEquals("keycloak-user-id", result.identidadKeycloak());
        verify(keycloak).provisionVendor("Luis", "Roman", "luis@example.test");
    }

    @Test
    void noReinvitaUnVendedorQueYaTieneIdentidadKeycloak() {
        Vendedor vinculado = vendedorPendiente();
        vinculado.setIdentidadKeycloak("existing-keycloak-id");
        when(repository.findById(7L)).thenReturn(java.util.Optional.of(vinculado));

        assertThrows(ReglaNegocioException.class, () -> service.enviarInvitacion(7L));

        verify(keycloak, never()).provisionVendor(any(), any(), any());
    }

    @Test
    void noInvitaUnVendedorInactivo() {
        Vendedor inactivo = vendedorPendiente();
        inactivo.setActivo(false);
        when(repository.findById(7L)).thenReturn(java.util.Optional.of(inactivo));

        assertThrows(ReglaNegocioException.class, () -> service.enviarInvitacion(7L));

        verify(keycloak, never()).provisionVendor(any(), any(), any());
    }

    @Test
    void eliminaLaCuentaKeycloakSiFallaLaVinculacionDelVendedorPendiente() {
        Vendedor pendiente = vendedorPendiente();
        when(repository.findById(7L)).thenReturn(java.util.Optional.of(pendiente));
        when(keycloak.provisionVendor("Luis", "Roman", "luis@example.test")).thenReturn("keycloak-user-id");
        when(repository.saveAndFlush(pendiente))
                .thenThrow(new DataIntegrityViolationException("duplicate"));

        assertThrows(DataIntegrityViolationException.class, () -> service.enviarInvitacion(7L));

        verify(keycloak).deleteUser("keycloak-user-id");
    }

    private static Vendedor vendedorPendiente() {
        Vendedor vendedor = new Vendedor();
        vendedor.setNombres("Luis");
        vendedor.setApellidos("Roman");
        vendedor.setCorreo("luis@example.test");
        return vendedor;
    }
}
