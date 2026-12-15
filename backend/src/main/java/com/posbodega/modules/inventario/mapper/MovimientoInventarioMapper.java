package com.posbodega.modules.inventario.mapper;

import com.posbodega.modules.inventario.domain.MovimientoInventario;
import com.posbodega.modules.inventario.dto.MovimientoInventarioResponseDto;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface MovimientoInventarioMapper {

    @Mapping(target = "productoId", source = "producto.id")
    @Mapping(target = "codigo", source = "producto.codigo")
    @Mapping(target = "producto", source = "producto.nombre")
    MovimientoInventarioResponseDto toResponse(MovimientoInventario movimiento);
}
