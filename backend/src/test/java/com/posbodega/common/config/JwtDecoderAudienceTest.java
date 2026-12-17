package com.posbodega.common.config;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidationException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.jwt.JwsHeader;
import com.nimbusds.jose.jwk.source.ImmutableJWKSet;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JwtDecoderAudienceTest {

    private static final String ISSUER = "https://identity.example.test/realms/pos-bodega";
    private static final String AUDIENCE = "vendeya-api";
    private static final String KEY_ID = "jwt-audience-test-key";

    private RSAKey signingKey;
    private NimbusJwtEncoder encoder;
    private NimbusJwtDecoder decoder;

    @BeforeEach
    void setUp() throws Exception {
        signingKey = new RSAKeyGenerator(2048).keyID(KEY_ID).algorithm(JWSAlgorithm.RS256).generate();
        encoder = new NimbusJwtEncoder(new ImmutableJWKSet<>(new JWKSet(signingKey)));
        decoder = NimbusJwtDecoder.withPublicKey(signingKey.toRSAPublicKey()).build();
        decoder.setJwtValidator(SecurityConfig.jwtValidator(ISSUER, AUDIENCE));
    }

    @Test
    void acceptsSignedTokenWithExpectedAudience() throws Exception {
        String token = signedToken(ISSUER, List.of(AUDIENCE), Instant.now().plusSeconds(300), List.of());

        Jwt decoded = assertDoesNotThrow(() -> decoder.decode(token));

        assertTrue(decoded.getAudience().contains(AUDIENCE));
    }

    @Test
    void acceptsSignedTokenWithMultipleAudiencesIncludingExpectedAudience() throws Exception {
        String token = signedToken(ISSUER, List.of("account", AUDIENCE), Instant.now().plusSeconds(300), List.of());

        Jwt decoded = assertDoesNotThrow(() -> decoder.decode(token));

        assertEquals(List.of("account", AUDIENCE), decoded.getAudience());
    }

    @Test
    void rejectsTokenWithoutAudience() throws Exception {
        String token = signedToken(ISSUER, null, Instant.now().plusSeconds(300), List.of());

        assertThrows(JwtValidationException.class, () -> decoder.decode(token));
    }

    @Test
    void rejectsTokenWithOnlyAccountAudience() throws Exception {
        String token = signedToken(ISSUER, List.of("account"), Instant.now().plusSeconds(300), List.of());

        assertThrows(JwtValidationException.class, () -> decoder.decode(token));
    }

    @Test
    void rejectsUnexpectedRequiredAudienceConfiguration() {
        assertThrows(IllegalArgumentException.class,
                () -> SecurityConfig.jwtValidator(ISSUER, "account"));
    }

    @Test
    void rejectsTokenFromDifferentIssuer() throws Exception {
        String token = signedToken("https://identity.example.test/realms/other", List.of(AUDIENCE),
                Instant.now().plusSeconds(300), List.of());

        assertThrows(JwtValidationException.class, () -> decoder.decode(token));
    }

    @Test
    void rejectsExpiredToken() throws Exception {
        String token = signedToken(ISSUER, List.of(AUDIENCE), Instant.now().minusSeconds(300), List.of());

        assertThrows(JwtValidationException.class, () -> decoder.decode(token));
    }

    @Test
    void rejectsTokenSignedByAnUntrustedKey() throws Exception {
        RSAKey otherKey = new RSAKeyGenerator(2048).keyID(KEY_ID).algorithm(JWSAlgorithm.RS256).generate();
        String token = signedToken(otherKey, ISSUER, List.of(AUDIENCE), Instant.now().plusSeconds(300), List.of());

        assertThrows(JwtException.class, () -> decoder.decode(token));
    }

    @Test
    void acceptedAudienceDoesNotChangeAdminOrVendorRoleMapping() throws Exception {
        Jwt admin = decoder.decode(signedToken(ISSUER, List.of(AUDIENCE), Instant.now().plusSeconds(300),
                List.of("ADMIN")));
        Jwt seller = decoder.decode(signedToken(ISSUER, List.of(AUDIENCE), Instant.now().plusSeconds(300),
                List.of("VENDEDOR")));

        assertEquals(Set.of("ROLE_ADMIN"), authorities(admin));
        assertEquals(Set.of("ROLE_VENDEDOR"), authorities(seller));
    }

    private Set<String> authorities(Jwt jwt) {
        return new SecurityConfig().keycloakJwtAuthenticationConverter().convert(jwt).getAuthorities().stream()
                .map(authority -> authority.getAuthority())
                .collect(Collectors.toSet());
    }

    private String signedToken(String issuer, List<String> audience, Instant expiresAt, List<String> roles)
            throws Exception {
        return signedToken(signingKey, issuer, audience, expiresAt, roles);
    }

    private String signedToken(RSAKey key, String issuer, List<String> audience, Instant expiresAt,
                               List<String> roles) throws Exception {
        Instant now = Instant.now();
        Instant issuedAt = expiresAt.isBefore(now) ? expiresAt.minusSeconds(60) : now.minusSeconds(5);
        JwtClaimsSet.Builder claims = JwtClaimsSet.builder()
                .issuer(issuer)
                .issuedAt(issuedAt)
                .expiresAt(expiresAt);
        if (audience != null) claims.audience(audience);
        if (!roles.isEmpty()) claims.claim("realm_access", Map.of("roles", roles));

        NimbusJwtEncoder tokenEncoder = key.equals(signingKey)
                ? encoder
                : new NimbusJwtEncoder(new ImmutableJWKSet<>(new JWKSet(key)));
        JwsHeader header = JwsHeader.with(SignatureAlgorithm.RS256).keyId(KEY_ID).build();
        return tokenEncoder.encode(JwtEncoderParameters.from(header, claims.build())).getTokenValue();
    }
}
