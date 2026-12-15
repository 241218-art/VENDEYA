package com.posbodega.modules.producto.dto;

import com.posbodega.modules.producto.domain.EstadoSolicitudProducto;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;

@Schema(requiredProperties = {"id", "estado", "vendedor", "correoVendedor", "creadoEn"})
public record SolicitudProductoResponseDto(
        Long id,
        String codigoBarras,
        String nombreSugerido,
        EstadoSolicitudProducto estado,
        String vendedor,
        String correoVendedor,
        Instant creadoEn
) { }
