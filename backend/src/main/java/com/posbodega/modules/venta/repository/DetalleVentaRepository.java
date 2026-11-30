package com.posbodega.modules.venta.repository;

import com.posbodega.modules.venta.domain.DetalleVenta;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DetalleVentaRepository extends JpaRepository<DetalleVenta, Long> {
    List<DetalleVenta> findByVenta_IdOrderByIdAsc(Long ventaId);
}
