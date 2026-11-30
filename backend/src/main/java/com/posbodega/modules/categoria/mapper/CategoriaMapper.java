package com.posbodega.modules.categoria.mapper;

import com.posbodega.modules.categoria.domain.Categoria;
import com.posbodega.modules.categoria.dto.CategoriaPatchDto;
import com.posbodega.modules.categoria.dto.CategoriaRequestDto;
import com.posbodega.modules.categoria.dto.CategoriaResponseDto;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(
        componentModel = "spring",
        nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE
)
public interface CategoriaMapper {

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "activo", ignore = true)
    Categoria toEntity(CategoriaRequestDto request);

    CategoriaResponseDto toResponse(Categoria categoria);

    @Mapping(target = "id", ignore = true)
    void update(CategoriaPatchDto patch, @MappingTarget Categoria categoria);
}
