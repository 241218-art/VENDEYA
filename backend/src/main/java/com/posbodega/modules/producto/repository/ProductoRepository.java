package com.posbodega.modules.producto.repository;

import com.posbodega.modules.producto.domain.Producto;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ProductoRepository extends JpaRepository<Producto, Long> {
    long countByActivoTrue();

    boolean existsByCodigo(String codigo);

    Optional<Producto> findByCodigoBarrasAndActivoTrue(String codigoBarras);
}
