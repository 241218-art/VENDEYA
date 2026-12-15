package com.posbodega.modules.venta.repository;

import com.posbodega.modules.venta.domain.Venta;

import java.time.Instant;
import java.util.List;

public interface VentaCriteriaRepository {
    List<Venta> buscarParaReporte(
            Instant desdeInclusivo,
            Instant hastaExclusivo,
            Long vendedorId,
            Long clienteId,
            Long metodoPagoId,
            String estado,
            Long productoId
    );
}
