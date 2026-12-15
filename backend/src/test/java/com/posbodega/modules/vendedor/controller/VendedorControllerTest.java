package com.posbodega.modules.vendedor.controller;

import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.modules.vendedor.domain.Vendedor;
import com.posbodega.modules.vendedor.dto.VendedorRequestDto;
import com.posbodega.modules.vendedor.dto.VendedorResponseDto;
import com.posbodega.modules.vendedor.mapper.VendedorMapper;
import com.posbodega.modules.vendedor.repository.VendedorRepository;
import com.posbodega.modules.vendedor.service.VendedorProvisioningService;
import org.springframework.dao.DataIntegrityViolationException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;
import org.mapstruct.factory.Mappers;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class VendedorControllerTest {

    private VendedorRepository repository;
    private VendedorProvisioningService provisioningService;
    private VendedorController controller;

    @BeforeEach
    void setUp() {
        repository = mock(VendedorRepository.class);
        provisioningService = mock(VendedorProvisioningService.class);
        controller = new VendedorController(repository, Mappers.getMapper(VendedorMapper.class), provisioningService);
    }

    @Test
    void actualCreaVendedorCuandoNoExisteYUsaSubjectDelToken() {
        Jwt jwt = jwtConPerfil();
        when(repository.findByIdentidadKeycloak("keycloak-subject"))
                .thenReturn(Optional.empty());
        when(repository.existsByCorreoIgnoreCase("hugo@example.test"))
                .thenReturn(false);
        when(repository.saveAndFlush(any(Vendedor.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        VendedorResponseDto result = controller.actual(jwt);

        assertEquals("keycloak-subject", result.identidadKeycloak());
        assertEquals("Hugo", result.nombres());
        assertEquals("Zuniga", result.apellidos());
        assertEquals("hugo@example.test", result.correo());
        assertEquals(true, result.activo());
        verify(repository).saveAndFlush(any(Vendedor.class));
    }

    @Test
    void actualDevuelveVendedorExistenteSinCrearOtro() {
        Jwt jwt = jwtConPerfil();
        Vendedor existente = new Vendedor();
        existente.setIdentidadKeycloak("keycloak-subject");
        existente.setNombres("Hugo");
        existente.setApellidos("Zuniga");
        existente.setCorreo("hugo@example.test");
        when(repository.findByIdentidadKeycloak("keycloak-subject"))
                .thenReturn(Optional.of(existente));

        VendedorResponseDto result = controller.actual(jwt);

        assertEquals("keycloak-subject", result.identidadKeycloak());
        verify(repository, never()).saveAndFlush(any(Vendedor.class));
    }

    @Test
    void actualExplicaCuandoFaltanClaimsDePerfil() {
        Jwt jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .claim("sub", "keycloak-subject")
                .build();
        when(repository.findByIdentidadKeycloak("keycloak-subject"))
                .thenReturn(Optional.empty());

        assertThrows(ReglaNegocioException.class, () -> controller.actual(jwt));

        verify(repository, never()).saveAndFlush(any(Vendedor.class));
    }

    @Test
    void actualNoVinculaUnCorreoQueYaPerteneceAOtroVendedor() {
        Jwt jwt = jwtConPerfil();
        when(repository.findByIdentidadKeycloak("keycloak-subject"))
                .thenReturn(Optional.empty());
        when(repository.existsByCorreoIgnoreCase("hugo@example.test"))
                .thenReturn(true);

        assertThrows(ReglaNegocioException.class, () -> controller.actual(jwt));

        verify(repository, never()).saveAndFlush(any(Vendedor.class));
    }

    @Test
    void actualRetornaVendedorSiOtroAccesoLoCreaAlMismoTiempo() {
        Jwt jwt = jwtConPerfil();
        Vendedor creadoEnParalelo = new Vendedor();
        creadoEnParalelo.setIdentidadKeycloak("keycloak-subject");
        creadoEnParalelo.setNombres("Hugo");
        creadoEnParalelo.setApellidos("Zuniga");
        creadoEnParalelo.setCorreo("hugo@example.test");
        when(repository.findByIdentidadKeycloak("keycloak-subject"))
                .thenReturn(Optional.empty(), Optional.of(creadoEnParalelo));
        when(repository.existsByCorreoIgnoreCase("hugo@example.test"))
                .thenReturn(false);
        when(repository.saveAndFlush(any(Vendedor.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate identity"));

        VendedorResponseDto result = controller.actual(jwt);

        assertEquals("keycloak-subject", result.identidadKeycloak());
    }

    @Test
    void listarDevuelveLosVendedoresConvertidos() {
        Vendedor vendedor = vendedor("keycloak-subject", "Hugo", "Zuniga", "hugo@example.test");
        when(repository.findAll()).thenReturn(List.of(vendedor));

        List<VendedorResponseDto> result = controller.listar();

        assertEquals(1, result.size());
        assertEquals("hugo@example.test", result.getFirst().correo());
    }

    @Test
    void crearYEnviarInvitacionDeleganAlServicio() {
        VendedorRequestDto request = new VendedorRequestDto("Ada", "Lovelace", "ada@example.test");
        VendedorResponseDto response = new VendedorResponseDto(
                1L, "keycloak-id", "Ada", "Lovelace", "ada@example.test", true, null);
        when(provisioningService.crear(request)).thenReturn(response);
        when(provisioningService.enviarInvitacion(1L)).thenReturn(response);

        assertEquals(response, controller.crear(request));
        assertEquals(response, controller.enviarInvitacion(1L));

        verify(provisioningService).crear(request);
        verify(provisioningService).enviarInvitacion(1L);
    }

    @Test
    void cambiarEstadoActualizaAlVendedorExistente() {
        Vendedor vendedor = vendedor("keycloak-subject", "Hugo", "Zuniga", "hugo@example.test");
        when(repository.findById(1L)).thenReturn(Optional.of(vendedor));
        when(repository.save(vendedor)).thenReturn(vendedor);

        VendedorResponseDto result = controller.cambiarEstado(
                1L, new VendedorController.EstadoVendedorRequest(false));

        assertEquals(false, result.activo());
        verify(repository).save(vendedor);
    }

    @Test
    void cambiarEstadoFallaCuandoElVendedorNoExiste() {
        when(repository.findById(1L)).thenReturn(Optional.empty());

        assertThrows(com.posbodega.common.exception.RecursoNoEncontradoException.class,
                () -> controller.cambiarEstado(1L, new VendedorController.EstadoVendedorRequest(true)));
        verify(repository, never()).save(any(Vendedor.class));
    }

    @Test
    void actualVinculaUnVendedorPreRegistradoConCorreoVerificado() {
        Jwt jwt = jwtConPerfilVerificado();
        Vendedor preRegistrado = vendedor(null, "Hugo", "Zuniga", "hugo@example.test");
        when(repository.findByIdentidadKeycloak("keycloak-subject")).thenReturn(Optional.empty());
        when(repository.findByCorreoIgnoreCase("hugo@example.test")).thenReturn(Optional.of(preRegistrado));
        when(repository.saveAndFlush(preRegistrado)).thenReturn(preRegistrado);

        VendedorResponseDto result = controller.actual(jwt);

        assertEquals("keycloak-subject", result.identidadKeycloak());
        verify(repository).saveAndFlush(preRegistrado);
    }

    @Test
    void actualNoVuelveAVincularUnPreRegistradoConElMismoSubject() {
        Jwt jwt = jwtConPerfilVerificado();
        Vendedor preRegistrado = vendedor("keycloak-subject", "Hugo", "Zuniga", "hugo@example.test");
        when(repository.findByIdentidadKeycloak("keycloak-subject")).thenReturn(Optional.empty());
        when(repository.findByCorreoIgnoreCase("hugo@example.test")).thenReturn(Optional.of(preRegistrado));

        assertEquals("keycloak-subject", controller.actual(jwt).identidadKeycloak());
        verify(repository, never()).saveAndFlush(any(Vendedor.class));
    }

    @Test
    void actualRechazaCorreoVinculadoAOtraIdentidad() {
        Jwt jwt = jwtConPerfilVerificado();
        Vendedor preRegistrado = vendedor("other-subject", "Hugo", "Zuniga", "hugo@example.test");
        when(repository.findByIdentidadKeycloak("keycloak-subject")).thenReturn(Optional.empty());
        when(repository.findByCorreoIgnoreCase("hugo@example.test")).thenReturn(Optional.of(preRegistrado));

        assertThrows(ReglaNegocioException.class, () -> controller.actual(jwt));
        verify(repository, never()).saveAndFlush(any(Vendedor.class));
    }

    @Test
    void actualRechazaVincularUnCorreoNoVerificado() {
        Jwt jwt = jwtConPerfil();
        Vendedor preRegistrado = vendedor(null, "Hugo", "Zuniga", "hugo@example.test");
        when(repository.findByIdentidadKeycloak("keycloak-subject")).thenReturn(Optional.empty());
        when(repository.findByCorreoIgnoreCase("hugo@example.test")).thenReturn(Optional.of(preRegistrado));

        assertThrows(ReglaNegocioException.class, () -> controller.actual(jwt));
        verify(repository, never()).saveAndFlush(any(Vendedor.class));
    }

    private static Jwt jwtConPerfil() {
        return Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .claim("sub", "keycloak-subject")
                .claim("given_name", "Hugo")
                .claim("family_name", "Zuniga")
                .claim("email", "hugo@example.test")
                .build();
    }

    private static Jwt jwtConPerfilVerificado() {
        return Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .claim("sub", "keycloak-subject")
                .claim("given_name", "Hugo")
                .claim("family_name", "Zuniga")
                .claim("email", "hugo@example.test")
                .claim("email_verified", true)
                .build();
    }

    private static Vendedor vendedor(String identity, String firstName, String lastName, String email) {
        Vendedor vendedor = new Vendedor();
        vendedor.setIdentidadKeycloak(identity);
        vendedor.setNombres(firstName);
        vendedor.setApellidos(lastName);
        vendedor.setCorreo(email);
        return vendedor;
    }
}
