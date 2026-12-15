package com.posbodega.modules.inventario.mapper;

import com.posbodega.modules.inventario.domain.Inventario;
import com.posbodega.modules.inventario.dto.InventarioResponseDto;
import com.posbodega.modules.producto.domain.Producto;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class InventarioMapperTest {

    private final InventarioMapper mapper = Mappers.getMapper(InventarioMapper.class);

    @Test
    void marksStockAtOrBelowMinimumAsLow() {
        Producto producto = new Producto();
        producto.setStockMinimo(new BigDecimal("5.000"));
        Inventario inventario = new Inventario();
        inventario.setProducto(producto);

        inventario.setStockActual(new BigDecimal("5.000"));
        InventarioResponseDto atMinimum = mapper.toResponse(inventario);
        inventario.setStockActual(new BigDecimal("4.999"));
        InventarioResponseDto belowMinimum = mapper.toResponse(inventario);
        inventario.setStockActual(new BigDecimal("5.001"));
        InventarioResponseDto aboveMinimum = mapper.toResponse(inventario);

        assertTrue(atMinimum.stockBajo());
        assertTrue(belowMinimum.stockBajo());
        assertFalse(aboveMinimum.stockBajo());
    }
}
