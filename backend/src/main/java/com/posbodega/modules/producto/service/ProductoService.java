package com.posbodega.modules.producto.service;

import com.posbodega.modules.producto.dto.ProductoPatchDto;
import com.posbodega.modules.producto.dto.ProductoRequestDto;
import com.posbodega.modules.producto.dto.ProductoResponseDto;

import java.util.List;

public interface ProductoService {

    List<ProductoResponseDto> listar();

    ProductoResponseDto buscarPorId(Long id);

    ProductoResponseDto buscarPorCodigoBarras(String codigoBarras);

    ProductoResponseDto crear(ProductoRequestDto request);

    ProductoResponseDto reemplazar(Long id, ProductoRequestDto request);

    ProductoResponseDto actualizarParcial(Long id, ProductoPatchDto patch);

    void desactivar(Long id);
}
