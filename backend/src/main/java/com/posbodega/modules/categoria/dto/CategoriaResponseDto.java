package com.posbodega.modules.categoria.dto;

import java.time.Instant;

public record CategoriaResponseDto(
        Long id,
        String nombre,
        String descripcion,
        boolean activo,
        Instant creadoEn,
        Instant actualizadoEn
) {
}
