package com.posbodega.modules.inventario.domain;

import com.posbodega.modules.producto.domain.Producto;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "movimientos_inventario")
public class MovimientoInventario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "producto_id", nullable = false)
    private Producto producto;

    @Column(nullable = false, length = 20)
    private String tipo;

    @Column(nullable = false, precision = 12, scale = 3)
    private BigDecimal cantidad;

    @Column(name = "stock_anterior", nullable = false, precision = 12, scale = 3)
    private BigDecimal stockAnterior;

    @Column(name = "stock_resultante", nullable = false, precision = 12, scale = 3)
    private BigDecimal stockResultante;

    @Column(nullable = false, length = 300)
    private String motivo;

    @Column(name = "venta_id")
    private Long ventaId;

    @Column(name = "actor_keycloak", length = 100)
    private String actorKeycloak;

    @Column(name = "creado_en", nullable = false, insertable = false, updatable = false)
    private Instant creadoEn;

    public void setProducto(Producto producto) { this.producto = producto; }
    public void setTipo(String tipo) { this.tipo = tipo; }
    public void setCantidad(BigDecimal cantidad) { this.cantidad = cantidad; }
    public void setStockAnterior(BigDecimal stockAnterior) { this.stockAnterior = stockAnterior; }
    public void setStockResultante(BigDecimal stockResultante) { this.stockResultante = stockResultante; }
    public void setMotivo(String motivo) { this.motivo = motivo; }
    public void setVentaId(Long ventaId) { this.ventaId = ventaId; }
    public void setActorKeycloak(String actorKeycloak) { this.actorKeycloak = actorKeycloak; }
    public Long getId() { return id; }
    public Producto getProducto() { return producto; }
    public String getTipo() { return tipo; }
    public BigDecimal getCantidad() { return cantidad; }
    public BigDecimal getStockAnterior() { return stockAnterior; }
    public BigDecimal getStockResultante() { return stockResultante; }
    public String getMotivo() { return motivo; }
    public Long getVentaId() { return ventaId; }
    public String getActorKeycloak() { return actorKeycloak; }
    public Instant getCreadoEn() { return creadoEn; }
}
