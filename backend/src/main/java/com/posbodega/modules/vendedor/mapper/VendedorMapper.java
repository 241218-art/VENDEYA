package com.posbodega.modules.vendedor.mapper;

import com.posbodega.modules.vendedor.domain.Vendedor;
import com.posbodega.modules.vendedor.dto.VendedorRequestDto;
import com.posbodega.modules.vendedor.dto.VendedorResponseDto;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface VendedorMapper {
    @Mapping(target = "activo", ignore = true)
    @Mapping(target = "identidadKeycloak", ignore = true)
    Vendedor toEntity(VendedorRequestDto request);
    VendedorResponseDto toResponse(Vendedor vendedor);
}
