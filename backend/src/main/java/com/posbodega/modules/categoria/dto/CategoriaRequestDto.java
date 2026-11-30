package com.posbodega.modules.categoria.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CategoriaRequestDto(
        @NotBlank @Size(max = 100) String nombre,
        @Size(max = 500) String descripcion
) {
}
