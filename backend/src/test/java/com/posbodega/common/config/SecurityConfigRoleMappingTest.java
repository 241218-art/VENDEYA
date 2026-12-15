package com.posbodega.common.config;

import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.Collection;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertTrue;

class SecurityConfigRoleMappingTest {

    @Test
    void mapsExistingRealmRoleNamesToApplicationAuthorities() {
        Jwt jwt = Jwt.withTokenValue("test-token")
                .header("alg", "none")
                .claim("sub", "user-id")
                .claim("realm_access", Map.of("roles", List.of("ADMINISTRACIÓN", "PROVEEDOR")))
                .build();

        Collection<GrantedAuthority> authorities = new SecurityConfig()
                .keycloakJwtAuthenticationConverter()
                .convert(jwt)
                .getAuthorities();

        assertTrue(authorities.stream().anyMatch(authority -> authority.getAuthority().equals("ROLE_ADMIN")));
        assertTrue(authorities.stream().anyMatch(authority -> authority.getAuthority().equals("ROLE_VENDEDOR")));
    }
}
