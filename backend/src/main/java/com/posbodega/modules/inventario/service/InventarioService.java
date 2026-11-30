package com.posbodega.modules.inventario.service;

import com.posbodega.modules.inventario.dto.InventarioResponseDto;
import com.posbodega.modules.inventario.dto.MovimientoInventarioRequestDto;
import com.posbodega.modules.inventario.dto.MovimientoInventarioResponseDto;

import java.util.List;

public interface InventarioService {
    List<InventarioResponseDto> listar();
    List<MovimientoInventarioResponseDto> listarMovimientos();
    InventarioResponseDto registrarMovimiento(MovimientoInventarioRequestDto request);
}
