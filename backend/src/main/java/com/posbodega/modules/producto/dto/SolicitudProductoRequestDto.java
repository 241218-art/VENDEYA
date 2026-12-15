package com.posbodega.modules.producto.dto;

import jakarta.validation.constraints.Size;

public record SolicitudProductoRequestDto(
        @Size(max = 100) String codigoBarras,
        @Size(max = 150) String nombreSugerido
) { }
