package com.posbodega.modules.venta.repository;

import com.posbodega.modules.cliente.domain.Cliente;
import com.posbodega.modules.venta.domain.DetalleVenta;
import com.posbodega.modules.venta.domain.PagoVenta;
import com.posbodega.modules.venta.domain.Venta;
import com.posbodega.modules.vendedor.domain.Vendedor;
import jakarta.persistence.EntityManager;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Repository
public class VentaCriteriaRepositoryImpl implements VentaCriteriaRepository {

    private static final String VENTA_RELATION = "venta";
    private static final String FECHA_VENTA = "fechaVenta";

    private final EntityManager entityManager;

    public VentaCriteriaRepositoryImpl(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    @Override
    public List<Venta> buscarParaReporte(
            Instant desdeInclusivo,
            Instant hastaExclusivo,
            Long vendedorId,
            Long clienteId,
            Long metodoPagoId,
            String estado,
            Long productoId
    ) {
        CriteriaBuilder criteriaBuilder = entityManager.getCriteriaBuilder();
        CriteriaQuery<Venta> criteriaQuery = criteriaBuilder.createQuery(Venta.class);
        Root<Venta> venta = criteriaQuery.from(Venta.class);
        List<Predicate> predicates = new ArrayList<>();

        if (desdeInclusivo != null) {
            predicates.add(criteriaBuilder.greaterThanOrEqualTo(
                    venta.<Instant>get(FECHA_VENTA),
                    desdeInclusivo
            ));
        }
        if (hastaExclusivo != null) {
            predicates.add(criteriaBuilder.lessThan(
                    venta.<Instant>get(FECHA_VENTA),
                    hastaExclusivo
            ));
        }
        if (vendedorId != null) {
            Join<Venta, Vendedor> vendedor = venta.join("vendedor", JoinType.INNER);
            predicates.add(criteriaBuilder.equal(vendedor.get("id"), vendedorId));
        }
        if (clienteId != null) {
            Join<Venta, Cliente> cliente = venta.join("cliente", JoinType.INNER);
            predicates.add(criteriaBuilder.equal(cliente.get("id"), clienteId));
        }
        if (metodoPagoId != null) {
            Subquery<Long> pagoSubquery = criteriaQuery.subquery(Long.class);
            Root<PagoVenta> pago = pagoSubquery.from(PagoVenta.class);
            pagoSubquery.select(pago.get(VENTA_RELATION).get("id"))
                    .where(
                            criteriaBuilder.equal(pago.get(VENTA_RELATION).get("id"), venta.get("id")),
                            criteriaBuilder.equal(pago.get("metodoPago").get("id"), metodoPagoId)
                    );
            predicates.add(criteriaBuilder.exists(pagoSubquery));
        }
        if (estado != null) {
            predicates.add(criteriaBuilder.equal(venta.get("estado"), estado));
        }
        if (productoId != null) {
            Subquery<Long> detalleSubquery = criteriaQuery.subquery(Long.class);
            Root<DetalleVenta> detalle = detalleSubquery.from(DetalleVenta.class);
            detalleSubquery.select(detalle.get(VENTA_RELATION).get("id"))
                    .where(
                            criteriaBuilder.equal(detalle.get(VENTA_RELATION).get("id"), venta.get("id")),
                            criteriaBuilder.equal(detalle.get("producto").get("id"), productoId)
                    );
            predicates.add(criteriaBuilder.exists(detalleSubquery));
        }

        venta.fetch("vendedor", JoinType.INNER);
        venta.fetch("cliente", JoinType.INNER);
        criteriaQuery.select(venta)
                .where(predicates.toArray(Predicate[]::new))
                .orderBy(criteriaBuilder.desc(venta.get(FECHA_VENTA)));

        return entityManager.createQuery(criteriaQuery).getResultList();
    }
}
