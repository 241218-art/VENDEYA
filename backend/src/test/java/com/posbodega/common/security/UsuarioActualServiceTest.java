package com.posbodega.common.security;

import com.posbodega.common.exception.RecursoNoEncontradoException;
import com.posbodega.modules.vendedor.domain.Vendedor;
import com.posbodega.modules.vendedor.repository.VendedorRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class UsuarioActualServiceTest {

    private final VendedorRepository repository = mock(VendedorRepository.class);
    private final UsuarioActualService service = new UsuarioActualService(repository);

    @AfterEach
    void clearAuthentication() {
        org.springframework.security.core.context.SecurityContextHolder.clearContext();
    }

    @Test
    void identifiesAdministratorsAndVendorsFromTheSecurityContext() {
        assertFalse(service.esAdministrador());
        authenticate("admin-user", "ROLE_ADMIN");
        assertTrue(service.esAdministrador());
        authenticate("seller-user", "ROLE_VENDEDOR");
        assertFalse(service.esAdministrador());
    }

    @Test
    void resolvesTheActiveVendorForTheAuthenticatedIdentity() {
        Vendedor vendor = new Vendedor();
        vendor.setIdentidadKeycloak("seller-user");
        authenticate("seller-user", "ROLE_VENDEDOR");
        when(repository.findByIdentidadKeycloak("seller-user")).thenReturn(Optional.of(vendor));

        assertSame(vendor, service.obtenerVendedorActual());
        assertTrue(vendor.isActivo());
        assertEquals("seller-user", service.identidadActual());
        verify(repository).findByIdentidadKeycloak("seller-user");
    }

    @Test
    void rejectsMissingOrInactiveVendorIdentities() {
        assertThrows(RecursoNoEncontradoException.class, service::obtenerVendedorActual);
        assertThrows(RecursoNoEncontradoException.class, service::identidadActual);

        authenticate("inactive-user", "ROLE_VENDEDOR");
        Vendedor inactive = new Vendedor();
        inactive.setActivo(false);
        when(repository.findByIdentidadKeycloak("inactive-user")).thenReturn(Optional.of(inactive));
        assertThrows(RecursoNoEncontradoException.class, service::obtenerVendedorActual);
    }

    private static void authenticate(String username, String role) {
        var authentication = UsernamePasswordAuthenticationToken.authenticated(
                username, null, List.of(new SimpleGrantedAuthority(role))
        );
        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(authentication);
    }
}
