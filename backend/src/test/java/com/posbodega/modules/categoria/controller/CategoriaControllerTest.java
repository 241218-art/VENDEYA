package com.posbodega.modules.categoria.controller;

import com.posbodega.modules.categoria.dto.CategoriaPatchDto;
import com.posbodega.modules.categoria.dto.CategoriaRequestDto;
import com.posbodega.modules.categoria.dto.CategoriaResponseDto;
import com.posbodega.modules.categoria.service.CategoriaService;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class CategoriaControllerTest {

    @Test
    void delegatesCategoryOperationsToTheService() {
        CategoriaService service = mock(CategoriaService.class);
        CategoriaController controller = new CategoriaController(service);
        CategoriaRequestDto request = new CategoriaRequestDto("Bebidas", "Frías");
        CategoriaPatchDto patch = new CategoriaPatchDto(null, null, false);
        CategoriaResponseDto response = new CategoriaResponseDto(2L, "Bebidas", "Frías", true, null, null);
        when(service.listar()).thenReturn(List.of(response));
        when(service.buscarPorId(2L)).thenReturn(response);
        when(service.crear(request)).thenReturn(response);
        when(service.reemplazar(2L, request)).thenReturn(response);
        when(service.actualizarParcial(2L, patch)).thenReturn(response);

        assertEquals(List.of(response), controller.listar());
        assertSame(response, controller.buscarPorId(2L));
        assertSame(response, controller.crear(request));
        assertSame(response, controller.reemplazar(2L, request));
        assertSame(response, controller.actualizarParcial(2L, patch));
        controller.desactivar(2L);

        verify(service).listar();
        verify(service).buscarPorId(2L);
        verify(service).crear(request);
        verify(service).reemplazar(2L, request);
        verify(service).actualizarParcial(2L, patch);
        verify(service).desactivar(2L);
    }
}
