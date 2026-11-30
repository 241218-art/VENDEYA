package com.posbodega.modules.vendedor.dto;

import java.time.Instant;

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
