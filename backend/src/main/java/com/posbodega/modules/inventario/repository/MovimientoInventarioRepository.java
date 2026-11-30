package com.posbodega.modules.inventario.repository;

import com.posbodega.modules.inventario.domain.MovimientoInventario;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MovimientoInventarioRepository extends JpaRepository<MovimientoInventario, Long> {
    java.util.List<MovimientoInventario> findAllByOrderByCreadoEnDesc();
}
