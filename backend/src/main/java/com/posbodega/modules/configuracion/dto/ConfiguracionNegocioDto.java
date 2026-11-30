package com.posbodega.modules.configuracion.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public record ConfiguracionNegocioDto(
        @NotBlank @Size(max = 150) String nombre,
        @Size(max = 30) String identificacionFiscal,
        @Size(max = 300) String direccion,
        @Size(max = 30) String telefono,
        @Email @Size(max = 254) String correo,
        @NotBlank @Pattern(regexp = "[A-Z]{3}") String moneda,
        Instant actualizadoEn
) {
}
