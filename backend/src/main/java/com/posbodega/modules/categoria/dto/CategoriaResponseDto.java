package com.posbodega.modules.categoria.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;

@Schema(requiredProperties = {"id", "nombre", "activo"})
public record CategoriaResponseDto(
        Long id,
        String nombre,
        String descripcion,
        boolean activo,
        Instant creadoEn,
        Instant actualizadoEn
) {
}
