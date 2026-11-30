package com.posbodega.modules.vendedor.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record MetodoPagoRequestDto(
        @NotBlank @Size(max = 80) String nombre,
        boolean requiereReferencia
) {
}
