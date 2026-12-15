package com.posbodega.common.exception;

import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpInputMessage;
import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.BindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();
    private final HttpServletRequest request = request();

    @Test
    void mapsNotFoundAndBusinessRuleExceptionsToTheirHttpStatuses() {
        var notFound = handler.handleNotFound(new RecursoNoEncontradoException("Producto", 8L), request);
        var conflict = handler.handleBusinessRule(new ReglaNegocioException("No se puede completar la venta."), request);

        assertEquals(HttpStatus.NOT_FOUND, notFound.getStatusCode());
        assertEquals("Producto no encontrado con id 8", notFound.getBody().message());
        assertEquals(HttpStatus.CONFLICT, conflict.getStatusCode());
        assertEquals("No se puede completar la venta.", conflict.getBody().message());
    }

    @Test
    void usesTheStatusPhraseWhenAResponseStatusHasNoReason() {
        var response = handler.handleResponseStatus(new ResponseStatusException(HttpStatus.BAD_REQUEST), request);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("Bad Request", response.getBody().message());
    }

    @Test
    void includesDistinctValidationErrorsAndSafeFallbackMessages() {
        BindingResult bindingResult = mock(BindingResult.class);
        MethodArgumentNotValidException exception = mock(MethodArgumentNotValidException.class);
        when(exception.getBindingResult()).thenReturn(bindingResult);
        when(bindingResult.getFieldErrors()).thenReturn(List.of(
                new FieldError("request", "nombre", "No puede estar vacío"),
                new FieldError("request", "nombre", "Mensaje repetido"),
                new FieldError("request", "precio", null)
        ));

        var response = handler.handleValidation(exception, request);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals("No puede estar vacío", response.getBody().validationErrors().get("nombre"));
        assertEquals("Valor inválido", response.getBody().validationErrors().get("precio"));
    }

    @Test
    void mapsIntegrityAndUnreadableRequestErrorsToSafeMessages() {
        var conflict = handler.handleDataIntegrity(new DataIntegrityViolationException("duplicate"), request);
        var unreadable = handler.handleUnreadableBody(
                new HttpMessageNotReadableException("invalid body", mock(HttpInputMessage.class)), request
        );

        assertEquals(HttpStatus.CONFLICT, conflict.getStatusCode());
        assertEquals("La operación entra en conflicto con datos existentes o relacionados", conflict.getBody().message());
        assertEquals(HttpStatus.BAD_REQUEST, unreadable.getStatusCode());
        assertEquals("El cuerpo de la solicitud no tiene un formato válido", unreadable.getBody().message());
    }

    private static HttpServletRequest request() {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getRequestURI()).thenReturn("/api/test");
        return request;
    }
}
