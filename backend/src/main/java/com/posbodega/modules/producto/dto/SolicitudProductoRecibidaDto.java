package com.posbodega.modules.producto.dto;

import com.posbodega.modules.producto.domain.EstadoSolicitudProducto;
import io.swagger.v3.oas.annotations.media.Schema;

@Schema(requiredProperties = {"estado", "yaExistia"})
public record SolicitudProductoRecibidaDto(
        String codigoBarras,
        String nombreSugerido,
        EstadoSolicitudProducto estado,
        boolean yaExistia
) { }
