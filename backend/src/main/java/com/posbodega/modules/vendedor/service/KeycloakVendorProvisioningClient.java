package com.posbodega.modules.vendedor.service;

import com.posbodega.common.config.KeycloakAdminProperties;
import com.posbodega.common.exception.ReglaNegocioException;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.util.List;

import static org.springframework.http.HttpStatus.BAD_GATEWAY;
import static org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE;

@Service
public class KeycloakVendorProvisioningClient {

    private static final Logger LOGGER = LoggerFactory.getLogger(KeycloakVendorProvisioningClient.class);
    private static final String VENDOR_ROLE = "VENDEDOR";
    private final RestClient restClient;
    private final KeycloakAdminProperties properties;

    public KeycloakVendorProvisioningClient(
            @Qualifier("keycloakAdminRestClient") RestClient keycloakAdminRestClient,
            KeycloakAdminProperties properties
    ) {
        this.restClient = keycloakAdminRestClient;
        this.properties = properties;
    }

    public String provisionVendor(String firstName, String lastName, String email) {
        String accessToken = serviceAccessToken();
        KeycloakRole vendorRole = vendorRole(accessToken);
        String userId = createUser(accessToken, firstName, lastName, email);

        try {
            assignVendorRole(accessToken, userId, vendorRole);
        } catch (RestClientResponseException | ResourceAccessException exception) {
            deleteUser(accessToken, userId);
            throw integrationFailure(
                    "Keycloak no permitió asignar el rol VENDEDOR. Revisa los permisos de la cuenta de servicio.",
                    exception
            );
        }

        try {
            sendInvitation(accessToken, userId);
        } catch (RestClientResponseException | ResourceAccessException exception) {
            deleteUser(accessToken, userId);
            throw integrationFailure(
                    "No se pudo enviar la invitación. Revisa la configuración de correo SMTP de Keycloak.",
                    exception
            );
        }

        return userId;
    }

    public void deleteUser(String userId) {
        String accessToken;
        try {
            accessToken = serviceAccessToken();
        } catch (ResponseStatusException exception) {
            LOGGER.error("No se pudo obtener un token de servicio para compensar el alta de Keycloak userId={}",
                    userId, exception);
            return;
        }
        deleteUser(accessToken, userId);
    }

    private String serviceAccessToken() {
        if (properties.clientSecret() == null || properties.clientSecret().isBlank()) {
            throw new ResponseStatusException(
                    SERVICE_UNAVAILABLE,
                    "La integración de altas con Keycloak no está configurada en el backend."
            );
        }

        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "client_credentials");
        form.add("scope", "kc-admin-api");
        form.add("client_id", properties.clientId());
        form.add("client_secret", properties.clientSecret());

        try {
            TokenResponse response = restClient.post()
                    .uri("/realms/{realm}/protocol/openid-connect/token", properties.realm())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(TokenResponse.class);
            if (response == null || response.accessToken() == null || response.accessToken().isBlank()) {
                throw new ResponseStatusException(BAD_GATEWAY, "Keycloak no devolvió un token para el servicio de altas.");
            }
            return response.accessToken();
        } catch (RestClientResponseException | ResourceAccessException exception) {
            throw integrationFailure("No se pudo autenticar el servicio de altas con Keycloak.", exception);
        }
    }

    private KeycloakRole vendorRole(String accessToken) {
        try {
            return getRealmRole(accessToken, VENDOR_ROLE);
        } catch (RestClientResponseException exception) {
            if (exception.getStatusCode() == HttpStatus.NOT_FOUND) {
                return legacyVendorRole(accessToken);
            }
            if (exception.getStatusCode() == HttpStatus.FORBIDDEN) {
                throw integrationFailure("La cuenta de servicio de Keycloak necesita el permiso view-realm.",
                        exception);
            }
            throw integrationFailure("No se pudo consultar el rol VENDEDOR en Keycloak.", exception);
        } catch (ResourceAccessException exception) {
            throw integrationFailure("No se pudo conectar con Keycloak para consultar el rol VENDEDOR.", exception);
        }
    }

    private KeycloakRole legacyVendorRole(String accessToken) {
        try {
            return getRealmRole(accessToken, "PROVEEDOR");
        } catch (RestClientResponseException exception) {
            if (exception.getStatusCode() == HttpStatus.NOT_FOUND) {
                throw new ResponseStatusException(SERVICE_UNAVAILABLE,
                        "El realm de Keycloak debe tener creado el rol VENDEDOR.", exception);
            }
            throw integrationFailure("No se pudo consultar el rol de vendedor en Keycloak.", exception);
        } catch (ResourceAccessException exception) {
            throw integrationFailure("No se pudo conectar con Keycloak para consultar el rol de vendedor.",
                    exception);
        }
    }

    private KeycloakRole getRealmRole(String accessToken, String roleName) {
        KeycloakRole role = restClient.get()
                .uri("/admin/realms/{realm}/roles/{role}", properties.realm(), roleName)
                .header(HttpHeaders.AUTHORIZATION, bearer(accessToken))
                .retrieve()
                .body(KeycloakRole.class);
        if (role == null || role.id() == null || role.id().isBlank()) {
            throw new ResponseStatusException(SERVICE_UNAVAILABLE,
                    "El realm de Keycloak debe tener creado el rol VENDEDOR o el rol anterior PROVEEDOR.");
        }
        return role;
    }

    private String createUser(String accessToken, String firstName, String lastName, String email) {
        try {
            ResponseEntity<Void> response = restClient.post()
                    .uri("/admin/realms/{realm}/users", properties.realm())
                    .header(HttpHeaders.AUTHORIZATION, bearer(accessToken))
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(new KeycloakUserRequest(email, email, firstName, lastName, true, false))
                    .retrieve()
                    .toBodilessEntity();
            URI location = response.getHeaders().getLocation();
            if (location == null || location.getPath() == null || location.getPath().isBlank()) {
                throw new ResponseStatusException(BAD_GATEWAY,
                        "Keycloak creó el usuario, pero no devolvió su identificador.");
            }
            String path = location.getPath();
            String userId = path.substring(path.lastIndexOf('/') + 1);
            if (userId.isBlank()) {
                throw new ResponseStatusException(BAD_GATEWAY,
                        "Keycloak creó el usuario, pero no devolvió un identificador válido.");
            }
            return userId;
        } catch (RestClientResponseException exception) {
            if (exception.getStatusCode() == HttpStatus.CONFLICT) {
                throw new ReglaNegocioException("Ya existe una cuenta de Keycloak con ese correo.");
            }
            if (exception.getStatusCode() == HttpStatus.FORBIDDEN) {
                throw integrationFailure("La cuenta de servicio de Keycloak necesita el permiso manage-users.",
                        exception);
            }
            throw integrationFailure("Keycloak no pudo crear la cuenta del vendedor.", exception);
        } catch (ResourceAccessException exception) {
            throw integrationFailure("No se pudo conectar con Keycloak para crear la cuenta del vendedor.", exception);
        }
    }

    private void assignVendorRole(String accessToken, String userId, KeycloakRole role) {
        restClient.post()
                .uri("/admin/realms/{realm}/users/{userId}/role-mappings/realm", properties.realm(), userId)
                .header(HttpHeaders.AUTHORIZATION, bearer(accessToken))
                .contentType(MediaType.APPLICATION_JSON)
                .body(List.of(role))
                .retrieve()
                .toBodilessEntity();
    }

    private void sendInvitation(String accessToken, String userId) {
        URI uri = UriComponentsBuilder
                .fromUriString(properties.baseUrl())
                .path("/admin/realms/{realm}/users/{userId}/execute-actions-email")
                .queryParam("client_id", properties.frontendClientId())
                .queryParam("redirect_uri", properties.frontendRedirectUri())
                .queryParam("lifespan", properties.invitationLifespanSeconds())
                .buildAndExpand(properties.realm(), userId)
                .encode()
                .toUri();
        restClient.put()
                .uri(uri)
                .header(HttpHeaders.AUTHORIZATION, bearer(accessToken))
                .contentType(MediaType.APPLICATION_JSON)
                .body(List.of("VERIFY_EMAIL", "UPDATE_PASSWORD"))
                .retrieve()
                .toBodilessEntity();
    }

    private void deleteUser(String accessToken, String userId) {
        try {
            restClient.delete()
                    .uri("/admin/realms/{realm}/users/{userId}", properties.realm(), userId)
                    .header(HttpHeaders.AUTHORIZATION, bearer(accessToken))
                    .retrieve()
                    .toBodilessEntity();
        } catch (RestClientResponseException | ResourceAccessException exception) {
            LOGGER.error("No se pudo limpiar el usuario Keycloak creado parcialmente, userId={}", userId, exception);
        }
    }

    private static String bearer(String accessToken) {
        return "Bearer " + accessToken;
    }

    private static ResponseStatusException integrationFailure(String message, Exception cause) {
        return new ResponseStatusException(BAD_GATEWAY, message, cause);
    }

    private record TokenResponse(@JsonProperty("access_token") String accessToken) {
    }

    private record KeycloakRole(String id, String name) {
    }

    private record KeycloakUserRequest(
            String username,
            String email,
            String firstName,
            String lastName,
            boolean enabled,
            boolean emailVerified
    ) {
    }
}
