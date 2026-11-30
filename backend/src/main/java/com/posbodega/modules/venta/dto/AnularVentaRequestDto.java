package com.posbodega.modules.venta.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AnularVentaRequestDto(@NotBlank @Size(max = 500) String motivo) {
}
