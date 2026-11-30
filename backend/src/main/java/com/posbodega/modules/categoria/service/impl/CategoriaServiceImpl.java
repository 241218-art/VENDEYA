package com.posbodega.modules.categoria.service.impl;

import com.posbodega.common.exception.RecursoNoEncontradoException;
import com.posbodega.modules.categoria.domain.Categoria;
import com.posbodega.modules.categoria.dto.CategoriaPatchDto;
import com.posbodega.modules.categoria.dto.CategoriaRequestDto;
import com.posbodega.modules.categoria.dto.CategoriaResponseDto;
import com.posbodega.modules.categoria.mapper.CategoriaMapper;
import com.posbodega.modules.categoria.repository.CategoriaRepository;
import com.posbodega.modules.categoria.service.CategoriaService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class CategoriaServiceImpl implements CategoriaService {

    private final CategoriaRepository repository;
    private final CategoriaMapper mapper;

    public CategoriaServiceImpl(CategoriaRepository repository, CategoriaMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategoriaResponseDto> listar() {
        return repository.findAll().stream().map(mapper::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public CategoriaResponseDto buscarPorId(Long id) {
        return mapper.toResponse(obtener(id));
    }

    @Override
    public CategoriaResponseDto crear(CategoriaRequestDto request) {
        Categoria categoria = mapper.toEntity(request);
        return mapper.toResponse(repository.save(categoria));
    }

    @Override
    public CategoriaResponseDto reemplazar(Long id, CategoriaRequestDto request) {
        Categoria categoria = obtener(id);
        categoria.setNombre(request.nombre());
        categoria.setDescripcion(request.descripcion());
        return mapper.toResponse(repository.save(categoria));
    }

    @Override
    public CategoriaResponseDto actualizarParcial(Long id, CategoriaPatchDto patch) {
        Categoria categoria = obtener(id);
        mapper.update(patch, categoria);
        return mapper.toResponse(repository.save(categoria));
    }

    @Override
    public void desactivar(Long id) {
        Categoria categoria = obtener(id);
        categoria.setActivo(false);
        repository.save(categoria);
    }

    private Categoria obtener(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Categoría", id));
    }
}
