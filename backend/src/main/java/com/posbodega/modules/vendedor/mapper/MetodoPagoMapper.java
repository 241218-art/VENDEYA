package com.posbodega.modules.vendedor.mapper;

import com.posbodega.modules.vendedor.domain.MetodoPago;
import com.posbodega.modules.vendedor.dto.MetodoPagoRequestDto;
import com.posbodega.modules.vendedor.dto.MetodoPagoResponseDto;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;

@Mapper(componentModel = "spring")
public interface MetodoPagoMapper {
    @Mapping(target = "activo", ignore = true)
    MetodoPago toEntity(MetodoPagoRequestDto request);
    MetodoPagoResponseDto toResponse(MetodoPago metodoPago);

    @Mapping(target = "activo", ignore = true)
    void update(MetodoPagoRequestDto request, @MappingTarget MetodoPago metodoPago);
}
