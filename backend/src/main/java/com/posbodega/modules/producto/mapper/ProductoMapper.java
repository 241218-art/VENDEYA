package com.posbodega.modules.producto.mapper;

import com.posbodega.modules.categoria.domain.Categoria;
import com.posbodega.modules.producto.domain.Producto;
import com.posbodega.modules.producto.dto.ProductoPatchDto;
import com.posbodega.modules.producto.dto.ProductoRequestDto;
import com.posbodega.modules.producto.dto.ProductoResponseDto;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.Named;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(
        componentModel = "spring",
        nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE
)
public interface ProductoMapper {

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "activo", ignore = true)
    @Mapping(target = "categoria", source = "categoriaId", qualifiedByName = "categoriaReference")
    @Mapping(target = "imagen", source = "imagen")
    Producto toEntity(ProductoRequestDto request);

    @Mapping(target = "categoriaId", source = "categoria.id")
    @Mapping(target = "categoriaNombre", source = "categoria.nombre")
    ProductoResponseDto toResponse(Producto producto);

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "categoria", source = "categoriaId", qualifiedByName = "categoriaReference")
    void update(ProductoPatchDto patch, @MappingTarget Producto producto);

    @Named("categoriaReference")
    default Categoria categoriaReference(Long categoriaId) {
        if (categoriaId == null) {
            return null;
        }
        Categoria categoria = new Categoria();
        categoria.setId(categoriaId);
        return categoria;
    }
}
