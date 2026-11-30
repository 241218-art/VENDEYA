package com.posbodega.modules.vendedor.repository;

import com.posbodega.modules.vendedor.domain.MetodoPago;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MetodoPagoRepository extends JpaRepository<MetodoPago, Long> {
    List<MetodoPago> findByActivoTrueOrderByNombreAsc();
    List<MetodoPago> findAllByOrderByNombreAsc();
}
