package com.posbodega.modules.categoria.service;

import com.posbodega.modules.categoria.dto.CategoriaPatchDto;
import com.posbodega.modules.categoria.dto.CategoriaRequestDto;
import com.posbodega.modules.categoria.dto.CategoriaResponseDto;

import java.util.List;

public interface CategoriaService {

    List<CategoriaResponseDto> listar();

    CategoriaResponseDto buscarPorId(Long id);

    CategoriaResponseDto crear(CategoriaRequestDto request);

    CategoriaResponseDto reemplazar(Long id, CategoriaRequestDto request);

    CategoriaResponseDto actualizarParcial(Long id, CategoriaPatchDto patch);

    void desactivar(Long id);
}
