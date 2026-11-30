package com.posbodega.modules.inventario.repository;

import com.posbodega.modules.inventario.domain.Inventario;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface InventarioRepository extends JpaRepository<Inventario, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from Inventario i where i.productoId = :productoId")
    Optional<Inventario> findByProductoIdForUpdate(@Param("productoId") Long productoId);

    List<Inventario> findAllByOrderByProducto_NombreAsc();

    @Query("select count(i) from Inventario i where i.stockActual <= i.producto.stockMinimo")
    long countAtOrBelowMinimum();
}
