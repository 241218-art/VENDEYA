package com.posbodega.common.exception;

import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GlobalExceptionHandlerResponseStatusTest {

    @Test
    void exposesSafeIntegrationReasonAndStatusToTheFrontend() {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getRequestURI()).thenReturn("/api/vendedores");
        ResponseStatusException exception = new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "La integración de altas con Keycloak no está configurada en el backend."
        );

        var response = new GlobalExceptionHandler().handleResponseStatus(exception, request);

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, response.getStatusCode());
        assertEquals("La integración de altas con Keycloak no está configurada en el backend.",
                response.getBody().message());
        assertEquals("/api/vendedores", response.getBody().path());
    }

    @Test
    void usesTheStatusPhraseWhenTheExceptionHasNoReason() {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getRequestURI()).thenReturn("/api/ventas");
        ResponseStatusException exception = new ResponseStatusException(HttpStatus.BAD_GATEWAY);

        var response = new GlobalExceptionHandler().handleResponseStatus(exception, request);

        assertEquals("Bad Gateway", response.getBody().message());
    }
}
