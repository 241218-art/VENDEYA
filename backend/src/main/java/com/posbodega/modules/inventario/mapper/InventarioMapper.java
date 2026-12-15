package com.posbodega.modules.inventario.mapper;

import com.posbodega.modules.inventario.domain.Inventario;
import com.posbodega.modules.inventario.dto.InventarioResponseDto;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface InventarioMapper {

    @Mapping(target = "productoId", source = "producto.id")
    @Mapping(target = "codigo", source = "producto.codigo")
    @Mapping(target = "producto", source = "producto.nombre")
    @Mapping(target = "stockMinimo", source = "producto.stockMinimo")
    @Mapping(
            target = "stockBajo",
            expression = "java(inventario.getStockActual().compareTo(inventario.getProducto().getStockMinimo()) <= 0)"
    )
    InventarioResponseDto toResponse(Inventario inventario);
}
