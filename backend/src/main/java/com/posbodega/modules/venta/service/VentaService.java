package com.posbodega.modules.venta.service;

import com.posbodega.modules.venta.dto.AnularVentaRequestDto;
import com.posbodega.modules.venta.dto.VentaRequestDto;
import com.posbodega.modules.venta.dto.VentaResponseDto;

import java.util.List;

public interface VentaService {
    VentaResponseDto crear(VentaRequestDto request);
    List<VentaResponseDto> listar();
    VentaResponseDto buscarPorId(Long id);
    VentaResponseDto anular(Long id, AnularVentaRequestDto request);
}
