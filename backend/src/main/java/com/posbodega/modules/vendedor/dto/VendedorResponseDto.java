package com.posbodega.modules.vendedor.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;

@Schema(requiredProperties = {"id", "nombres", "apellidos", "activo", "creadoEn"})
public record VendedorResponseDto(
        Long id,
        String identidadKeycloak,
        String nombres,
        String apellidos,
        String correo,
        boolean activo,
        Instant creadoEn
) {
}
