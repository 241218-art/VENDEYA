package com.posbodega.modules.venta.repository;

import com.posbodega.modules.venta.domain.Venta;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.time.Instant;

public interface VentaRepository extends JpaRepository<Venta, Long> {

    List<Venta> findAllByOrderByFechaVentaDesc();
    List<Venta> findTop5ByEstadoOrderByFechaVentaDesc(String estado);
    List<Venta> findByVendedor_IdOrderByFechaVentaDesc(Long vendedorId);
    List<Venta> findTop5ByEstadoAndVendedor_IdOrderByFechaVentaDesc(String estado, Long vendedorId);
    List<Venta> findByFechaVentaGreaterThanEqualAndFechaVentaLessThanOrderByFechaVentaDesc(
            Instant desde,
            Instant hasta
    );

    @Query("select count(v) from Venta v where v.estado = 'COMPLETADA' and v.fechaVenta >= :desde and v.fechaVenta < :hasta")
    long countCompletedBetween(@Param("desde") Instant desde, @Param("hasta") Instant hasta);

    @Query("select coalesce(sum(v.total), 0) from Venta v where v.estado = 'COMPLETADA' and v.fechaVenta >= :desde and v.fechaVenta < :hasta")
    java.math.BigDecimal sumCompletedBetween(@Param("desde") Instant desde, @Param("hasta") Instant hasta);

    @Query("select count(v) from Venta v where v.vendedor.id = :vendedorId and v.estado = 'COMPLETADA' and v.fechaVenta >= :desde and v.fechaVenta < :hasta")
    long countCompletedBetweenForSeller(
            @Param("vendedorId") Long vendedorId,
            @Param("desde") Instant desde,
            @Param("hasta") Instant hasta
    );

    @Query("select coalesce(sum(v.total), 0) from Venta v where v.vendedor.id = :vendedorId and v.estado = 'COMPLETADA' and v.fechaVenta >= :desde and v.fechaVenta < :hasta")
    java.math.BigDecimal sumCompletedBetweenForSeller(
            @Param("vendedorId") Long vendedorId,
            @Param("desde") Instant desde,
            @Param("hasta") Instant hasta
    );

    @Query("select count(v) from Venta v where v.vendedor.id = :vendedorId and v.estado = 'COMPLETADA'")
    long countCompletedForSeller(@Param("vendedorId") Long vendedorId);

    Optional<Venta> findByIdAndVendedor_Id(Long id, Long vendedorId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from Venta v where v.id = :id")
    Optional<Venta> findByIdForUpdate(@Param("id") Long id);
}
