package com.posbodega.modules.vendedor.dto;

public record MetodoPagoResponseDto(Long id, String nombre, boolean requiereReferencia, boolean activo) {
}
