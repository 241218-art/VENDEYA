package com.posbodega.common.config;

import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class SecurityConfigTest {

    private final SecurityConfig securityConfig = new SecurityConfig();

    @Test
    void convierteRolesAdmitidosDeKeycloakEnAutoridadesDeSpring() {
        Jwt jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .claim("realm_access", Map.of("roles",
                        List.of("ADMIN", "ADMINISTRACIÓN", "VENDEDOR", "PROVEEDOR", "OTHER", 42)))
                .build();

        var authentication = securityConfig.keycloakJwtAuthenticationConverter().convert(jwt);
        Set<String> authorities = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .collect(Collectors.toSet());

        assertEquals(Set.of("ROLE_ADMIN", "ROLE_VENDEDOR"), authorities);
    }

    @Test
    void noAsignaAutoridadesCuandoFaltanLosRolesDelRealm() {
        Jwt noRealmAccess = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .claim("sub", "user")
                .build();
        Jwt rolesAusentes = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .claim("realm_access", Map.of())
                .build();
        Jwt rolesInvalidos = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .claim("realm_access", Map.of("roles", "ADMIN"))
                .build();

        assertTrue(convert(noRealmAccess).getAuthorities().isEmpty());
        assertTrue(convert(rolesAusentes).getAuthorities().isEmpty());
        assertTrue(convert(rolesInvalidos).getAuthorities().isEmpty());
    }

    private org.springframework.security.authentication.AbstractAuthenticationToken convert(Jwt jwt) {
        return securityConfig.keycloakJwtAuthenticationConverter().convert(jwt);
    }
}
