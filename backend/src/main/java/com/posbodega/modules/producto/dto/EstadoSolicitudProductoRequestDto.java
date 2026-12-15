package com.posbodega.modules.producto.dto;

import com.posbodega.modules.producto.domain.EstadoSolicitudProducto;
import jakarta.validation.constraints.NotNull;

public record EstadoSolicitudProductoRequestDto(
        @NotNull EstadoSolicitudProducto estado
) { }
