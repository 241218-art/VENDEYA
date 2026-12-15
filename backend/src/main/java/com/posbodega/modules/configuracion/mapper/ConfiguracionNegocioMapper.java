package com.posbodega.modules.configuracion.mapper;

import com.posbodega.modules.configuracion.domain.ConfiguracionNegocio;
import com.posbodega.modules.configuracion.dto.ConfiguracionNegocioDto;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;

@Mapper(componentModel = "spring")
public interface ConfiguracionNegocioMapper {

    ConfiguracionNegocioDto toDto(ConfiguracionNegocio configuracion);

    @Mapping(target = "actualizadoEn", ignore = true)
    void update(ConfiguracionNegocioDto request, @MappingTarget ConfiguracionNegocio configuracion);
}
