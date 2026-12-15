package com.posbodega.modules.producto.repository;

import com.posbodega.modules.producto.domain.EstadoSolicitudProducto;
import com.posbodega.modules.producto.domain.SolicitudProducto;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SolicitudProductoRepository extends JpaRepository<SolicitudProducto, Long> {
    Optional<SolicitudProducto> findFirstByCodigoBarrasAndEstadoOrderByCreadoEnAsc(
            String codigoBarras,
            EstadoSolicitudProducto estado
    );

    Optional<SolicitudProducto> findFirstByNombreSugeridoIgnoreCaseAndEstadoOrderByCreadoEnAsc(
            String nombreSugerido,
            EstadoSolicitudProducto estado
    );

    List<SolicitudProducto> findByEstadoOrderByCreadoEnAsc(EstadoSolicitudProducto estado);
}
