package com.posbodega.modules.venta.repository;

import com.posbodega.modules.venta.domain.PagoVenta;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PagoVentaRepository extends JpaRepository<PagoVenta, Long> {
    List<PagoVenta> findByVenta_IdOrderByIdAsc(Long ventaId);
}
