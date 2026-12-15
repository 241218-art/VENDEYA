package com.posbodega.modules.vendedor.service;

import com.posbodega.common.config.KeycloakAdminProperties;
import com.posbodega.common.exception.ReglaNegocioException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.http.HttpStatus.CREATED;
import static org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR;
import static org.springframework.http.HttpStatus.NO_CONTENT;

class KeycloakVendorProvisioningClientTest {

    private static final String BASE_URL = "http://keycloak.test";

    private MockRestServiceServer server;
    private KeycloakVendorProvisioningClient client;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder().baseUrl(BASE_URL);
        server = MockRestServiceServer.bindTo(builder).build();
        client = new KeycloakVendorProvisioningClient(
                builder.build(),
                new KeycloakAdminProperties(
                        BASE_URL,
                        "pos-bodega",
                        "vendeya-provisioning",
                        "test-client-secret",
                        "pos-bodega-frontend",
                        "http://localhost:4200/",
                        86400
                )
        );
    }

    @Test
    void creaUsuarioAsignaVendedorYEnviaEnlaceDeActivacion() {
        expectServiceToken();
        expectVendorRole();
        server.expect(requestTo(BASE_URL + "/admin/realms/pos-bodega/users"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().json("""
                        {
                          "username": "ada@example.test",
                          "email": "ada@example.test",
                          "firstName": "Ada",
                          "lastName": "Lovelace",
                          "enabled": true,
                          "emailVerified": false
                        }
                        """))
                .andRespond(withStatus(CREATED)
                        .header(HttpHeaders.LOCATION, BASE_URL + "/admin/realms/pos-bodega/users/keycloak-user-id"));
        expectVendorRoleAssignment();
        expectInvitation();

        String id = client.provisionVendor("Ada", "Lovelace", "ada@example.test");

        assertEquals("keycloak-user-id", id);
        server.verify();
    }

    @Test
    void usaElRolAnteriorProveedorCuandoElRealmAunNoTieneVendedor() {
        expectServiceToken();
        server.expect(requestTo(BASE_URL + "/admin/realms/pos-bodega/roles/VENDEDOR"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withStatus(org.springframework.http.HttpStatus.NOT_FOUND));
        server.expect(requestTo(BASE_URL + "/admin/realms/pos-bodega/roles/PROVEEDOR"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(
                        "{\"id\":\"legacy-vendor-role-id\",\"name\":\"PROVEEDOR\"}",
                        MediaType.APPLICATION_JSON
                ));
        server.expect(requestTo(BASE_URL + "/admin/realms/pos-bodega/users"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(CREATED)
                        .header(HttpHeaders.LOCATION, BASE_URL + "/admin/realms/pos-bodega/users/keycloak-user-id"));
        server.expect(requestTo(BASE_URL + "/admin/realms/pos-bodega/users/keycloak-user-id/role-mappings/realm"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().json("[{\"id\":\"legacy-vendor-role-id\",\"name\":\"PROVEEDOR\"}]"))
                .andRespond(withStatus(NO_CONTENT));
        expectInvitation();

        assertEquals("keycloak-user-id", client.provisionVendor("Ada", "Lovelace", "ada@example.test"));
        server.verify();
    }

    @Test
    void noContinuaCuandoLaCuentaYaExisteEnKeycloak() {
        expectServiceToken();
        expectVendorRole();
        server.expect(requestTo(BASE_URL + "/admin/realms/pos-bodega/users"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(org.springframework.http.HttpStatus.CONFLICT));

        assertThrows(ReglaNegocioException.class,
                () -> client.provisionVendor("Ada", "Lovelace", "ada@example.test"));
        server.verify();
    }

    @Test
    void eliminaElUsuarioSiKeycloakNoPuedeEnviarLaInvitacion() {
        expectServiceToken();
        expectVendorRole();
        server.expect(requestTo(BASE_URL + "/admin/realms/pos-bodega/users"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(CREATED)
                        .header(HttpHeaders.LOCATION, BASE_URL + "/admin/realms/pos-bodega/users/keycloak-user-id"));
        expectVendorRoleAssignment();
        server.expect(request -> assertTrue(request.getURI().getPath()
                        .endsWith("/users/keycloak-user-id/execute-actions-email")))
                .andExpect(method(HttpMethod.PUT))
                .andRespond(withStatus(INTERNAL_SERVER_ERROR));
        server.expect(requestTo(BASE_URL + "/admin/realms/pos-bodega/users/keycloak-user-id"))
                .andExpect(method(HttpMethod.DELETE))
                .andRespond(withStatus(NO_CONTENT));

        assertThrows(ResponseStatusException.class,
                () -> client.provisionVendor("Ada", "Lovelace", "ada@example.test"));
        server.verify();
    }

    @Test
    void noIntentaContactarKeycloakCuandoFaltaElSecretoDelServicio() {
        KeycloakAdminProperties unconfigured = new KeycloakAdminProperties(
                BASE_URL,
                "pos-bodega",
                "vendeya-provisioning",
                "",
                "pos-bodega-frontend",
                "http://localhost:4200/",
                86400
        );
        RestClient.Builder builder = RestClient.builder().baseUrl(BASE_URL);
        MockRestServiceServer noRequestServer = MockRestServiceServer.bindTo(builder).build();
        KeycloakVendorProvisioningClient unconfiguredClient =
                new KeycloakVendorProvisioningClient(builder.build(), unconfigured);

        assertThrows(ResponseStatusException.class,
                () -> unconfiguredClient.provisionVendor("Ada", "Lovelace", "ada@example.test"));
        noRequestServer.verify();
    }

    private void expectServiceToken() {
        server.expect(requestTo(BASE_URL + "/realms/pos-bodega/protocol/openid-connect/token"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().string(org.hamcrest.Matchers.allOf(
                        org.hamcrest.Matchers.containsString("grant_type=client_credentials"),
                        org.hamcrest.Matchers.containsString("scope=kc-admin-api")
                )))
                .andRespond(withSuccess(
                        "{\"access_token\":\"service-token\"}",
                        MediaType.APPLICATION_JSON
                ));
    }

    private void expectVendorRole() {
        server.expect(requestTo(BASE_URL + "/admin/realms/pos-bodega/roles/VENDEDOR"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(
                        "{\"id\":\"vendor-role-id\",\"name\":\"VENDEDOR\"}",
                        MediaType.APPLICATION_JSON
                ));
    }

    private void expectVendorRoleAssignment() {
        server.expect(requestTo(BASE_URL + "/admin/realms/pos-bodega/users/keycloak-user-id/role-mappings/realm"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().json("[{\"id\":\"vendor-role-id\",\"name\":\"VENDEDOR\"}]"))
                .andRespond(withStatus(NO_CONTENT));
    }

    private void expectInvitation() {
        server.expect(request -> assertTrue(request.getURI().getPath()
                        .endsWith("/admin/realms/pos-bodega/users/keycloak-user-id/execute-actions-email")))
                .andExpect(method(HttpMethod.PUT))
                .andExpect(content().json("[\"VERIFY_EMAIL\",\"UPDATE_PASSWORD\"]"))
                .andRespond(withStatus(NO_CONTENT));
    }
}
