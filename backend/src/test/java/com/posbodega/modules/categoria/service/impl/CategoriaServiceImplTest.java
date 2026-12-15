package com.posbodega.modules.categoria.service.impl;

import com.posbodega.common.exception.RecursoNoEncontradoException;
import com.posbodega.modules.categoria.domain.Categoria;
import com.posbodega.modules.categoria.dto.CategoriaPatchDto;
import com.posbodega.modules.categoria.dto.CategoriaRequestDto;
import com.posbodega.modules.categoria.dto.CategoriaResponseDto;
import com.posbodega.modules.categoria.mapper.CategoriaMapper;
import com.posbodega.modules.categoria.repository.CategoriaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class CategoriaServiceImplTest {

    private CategoriaRepository repository;
    private CategoriaMapper mapper;
    private CategoriaServiceImpl service;

    @BeforeEach
    void setUp() {
        repository = mock(CategoriaRepository.class);
        mapper = mock(CategoriaMapper.class);
        service = new CategoriaServiceImpl(repository, mapper);
    }

    @Test
    void listsAndLoadsCategoriesById() {
        Categoria category = category();
        CategoriaResponseDto response = response();
        when(repository.findAll()).thenReturn(List.of(category));
        when(repository.findById(4L)).thenReturn(Optional.of(category));
        when(mapper.toResponse(category)).thenReturn(response);

        assertEquals(List.of(response), service.listar());
        assertSame(response, service.buscarPorId(4L));
        verify(repository).findAll();
        verify(repository).findById(4L);
    }

    @Test
    void createsAndReplacesCategories() {
        CategoriaRequestDto request = new CategoriaRequestDto("Bebidas", "Frías");
        Categoria category = category();
        CategoriaResponseDto response = response();
        when(mapper.toEntity(request)).thenReturn(category);
        when(repository.save(category)).thenReturn(category);
        when(repository.findById(4L)).thenReturn(Optional.of(category));
        when(mapper.toResponse(category)).thenReturn(response);

        assertSame(response, service.crear(request));
        assertSame(response, service.reemplazar(4L, request));
        assertEquals("Bebidas", category.getNombre());
        assertEquals("Frías", category.getDescripcion());
        verify(repository, times(2)).save(category);
    }

    @Test
    void appliesPartialUpdatesAndDeactivatesCategories() {
        Categoria category = category();
        CategoriaPatchDto patch = new CategoriaPatchDto(null, "Actualizada", false);
        when(repository.findById(4L)).thenReturn(Optional.of(category));
        when(repository.save(category)).thenReturn(category);
        when(mapper.toResponse(category)).thenReturn(response());

        service.actualizarParcial(4L, patch);
        service.desactivar(4L);

        verify(mapper).update(patch, category);
        assertFalse(category.isActivo());
        verify(repository, times(2)).save(category);
    }

    @Test
    void reportsWhenARequestedCategoryDoesNotExist() {
        when(repository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class, () -> service.buscarPorId(99L));
        verify(repository).findById(99L);
    }

    private static Categoria category() {
        Categoria category = new Categoria();
        category.setId(4L);
        category.setNombre("Abarrotes");
        category.setDescripcion("Productos secos");
        return category;
    }

    private static CategoriaResponseDto response() {
        return new CategoriaResponseDto(4L, "Abarrotes", "Productos secos", true, null, null);
    }
}
