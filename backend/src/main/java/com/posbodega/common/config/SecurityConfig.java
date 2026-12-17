package com.posbodega.common.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.expression.WebExpressionAuthorizationManager;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    private static final String ADMIN_ROLE = "ADMIN";
    private static final String ADMIN_ROLE_ALIAS = "ADMINISTRACIÓN";
    private static final String VENDOR_ROLE = "VENDEDOR";
    private static final String LEGACY_VENDOR_ROLE = "PROVEEDOR";
    private static final String REQUIRED_JWT_AUDIENCE = "vendeya-api";
    private static final String ADMIN_AUTHORITY = "ROLE_" + ADMIN_ROLE;
    private static final String VENDOR_AUTHORITY = "ROLE_" + VENDOR_ROLE;
    private static final String PRODUCTS_PATH = "/api/productos/**";
    private static final String CATEGORIES_PATH = "/api/categorias/**";
    private static final String PAYMENT_METHODS_PATH = "/api/metodos-pago/**";

    @Bean
    JwtDecoder jwtDecoder(
            @Value("${spring.security.oauth2.resourceserver.jwt.jwk-set-uri}") String jwkSetUri,
            @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri}") String issuer,
            @Value("${vendeya.security.jwt.audience}") String audience
    ) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(jwkSetUri).build();
        decoder.setJwtValidator(jwtValidator(issuer, audience));
        return decoder;
    }

    static OAuth2TokenValidator<Jwt> jwtValidator(String issuer, String audience) {
        String requiredAudience = audience == null ? "" : audience.trim();
        if (requiredAudience.isEmpty()) {
            throw new IllegalArgumentException("La audiencia JWT requerida no puede estar vacia.");
        }
        if (!REQUIRED_JWT_AUDIENCE.equals(requiredAudience)) {
            throw new IllegalArgumentException("La audiencia JWT configurada debe ser vendeya-api.");
        }

        OAuth2TokenValidator<Jwt> audienceValidator = jwt -> jwt.getAudience() != null
                && jwt.getAudience().contains(requiredAudience)
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(new OAuth2Error(
                        "invalid_token",
                        "El token no contiene la audiencia requerida.",
                        null
                ));

        return new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(issuer),
                audienceValidator
        );
    }

    @Bean
    SecurityFilterChain apiSecurity(HttpSecurity http) throws Exception {
        return http
                .csrf(csrf -> csrf.ignoringRequestMatchers("/api/**"))
                .cors(Customizer.withDefaults())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(authorize -> authorize
                        .requestMatchers(
                                "/swagger-ui.html",
                                "/swagger-ui/**",
                                "/v3/api-docs",
                                "/v3/api-docs/**"
                        )
                        .permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/salud").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/dashboard").hasRole(ADMIN_ROLE)
                        .requestMatchers(HttpMethod.GET, "/api/inventario/movimientos/**").hasRole(ADMIN_ROLE)
                        .requestMatchers(HttpMethod.GET, "/api/metodos-pago/admin").hasRole(ADMIN_ROLE)
                        .requestMatchers(HttpMethod.GET, PRODUCTS_PATH, CATEGORIES_PATH,
                                "/api/inventario/**", PAYMENT_METHODS_PATH).hasAnyRole(ADMIN_ROLE, VENDOR_ROLE)
                        .requestMatchers(HttpMethod.POST, "/api/productos/solicitudes").hasRole(VENDOR_ROLE)
                        .requestMatchers(HttpMethod.POST, PAYMENT_METHODS_PATH).hasRole(ADMIN_ROLE)
                        .requestMatchers(HttpMethod.PUT, PAYMENT_METHODS_PATH).hasRole(ADMIN_ROLE)
                        .requestMatchers(HttpMethod.PATCH, PAYMENT_METHODS_PATH).hasRole(ADMIN_ROLE)
                        .requestMatchers(HttpMethod.DELETE, PAYMENT_METHODS_PATH).hasRole(ADMIN_ROLE)
                        .requestMatchers(HttpMethod.POST, "/api/ventas")
                        .access(new WebExpressionAuthorizationManager(
                                "hasRole('" + VENDOR_ROLE + "') and !hasRole('" + ADMIN_ROLE + "')"))
                        .requestMatchers(HttpMethod.GET, "/api/ventas/**").hasAnyRole(ADMIN_ROLE, VENDOR_ROLE)
                        .requestMatchers(HttpMethod.POST, "/api/ventas/*/anulacion").hasRole(ADMIN_ROLE)
                        .requestMatchers(HttpMethod.GET, "/api/vendedores/me").hasAnyRole(ADMIN_ROLE, VENDOR_ROLE)
                        .requestMatchers("/api/reportes/**", "/api/configuracion/**", "/api/vendedores/**")
                        .hasRole(ADMIN_ROLE)
                        .requestMatchers("/api/inventario/**").hasRole(ADMIN_ROLE)
                        .requestMatchers(HttpMethod.POST, CATEGORIES_PATH, PRODUCTS_PATH).hasRole(ADMIN_ROLE)
                        .requestMatchers(HttpMethod.PUT, CATEGORIES_PATH, PRODUCTS_PATH).hasRole(ADMIN_ROLE)
                        .requestMatchers(HttpMethod.PATCH, CATEGORIES_PATH, PRODUCTS_PATH).hasRole(ADMIN_ROLE)
                        .requestMatchers(HttpMethod.DELETE, CATEGORIES_PATH, PRODUCTS_PATH).hasRole(ADMIN_ROLE)
                        .anyRequest().authenticated()
                )
                .oauth2ResourceServer(resourceServer -> resourceServer
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(keycloakJwtAuthenticationConverter())))
                .build();
    }

    @Bean
    Converter<Jwt, AbstractAuthenticationToken> keycloakJwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(this::realmRoles);
        return converter::convert;
    }

    private Collection<GrantedAuthority> realmRoles(Jwt jwt) {
        Map<String, Object> realmAccess = jwt.getClaimAsMap("realm_access");
        if (realmAccess == null || !(realmAccess.get("roles") instanceof Collection<?> roles)) {
            return List.of();
        }
        List<GrantedAuthority> authorities = new ArrayList<>();
        for (Object role : roles) {
            if (role instanceof String name) {
                if (name.equals(ADMIN_ROLE) || name.equals(ADMIN_ROLE_ALIAS)) {
                    authorities.add(new SimpleGrantedAuthority(ADMIN_AUTHORITY));
                } else if (name.equals(VENDOR_ROLE) || name.equals(LEGACY_VENDOR_ROLE)) {
                    authorities.add(new SimpleGrantedAuthority(VENDOR_AUTHORITY));
                }
            }
        }
        return authorities;
    }
}
