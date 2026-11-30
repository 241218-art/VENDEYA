package com.posbodega.modules.categoria.dto;

import jakarta.validation.constraints.Size;

public record CategoriaPatchDto(
        @Size(max = 100) String nombre,
        @Size(max = 500) String descripcion,
        Boolean activo
) {
}
