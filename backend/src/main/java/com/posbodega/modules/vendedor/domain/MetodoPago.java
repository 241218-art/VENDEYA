package com.posbodega.modules.vendedor.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "metodos_pago")
public class MetodoPago {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 80)
    private String nombre;

    @Column(name = "requiere_referencia", nullable = false)
    private boolean requiereReferencia;

    @Enumerated(EnumType.STRING)
    @Column(name = "modo_referencia", nullable = false, length = 20)
    private ModoReferencia modoReferencia = ModoReferencia.NO_REQUERIDA;

    @Column(name = "imagen_qr", columnDefinition = "MEDIUMTEXT")
    private String imagenQr;

    @Column(nullable = false)
    private boolean activo = true;

    public Long getId() { return id; }
    public String getNombre() { return nombre; }
    public void setNombre(String nombre) { this.nombre = nombre; }
    public boolean isRequiereReferencia() { return requiereReferencia; }
    public void setRequiereReferencia(boolean requiereReferencia) {
        this.requiereReferencia = requiereReferencia;
        this.modoReferencia = requiereReferencia ? ModoReferencia.OBLIGATORIA : ModoReferencia.NO_REQUERIDA;
    }
    public ModoReferencia getModoReferencia() { return modoReferencia; }
    public void setModoReferencia(ModoReferencia modoReferencia) {
        this.modoReferencia = modoReferencia == null ? ModoReferencia.NO_REQUERIDA : modoReferencia;
        this.requiereReferencia = this.modoReferencia == ModoReferencia.OBLIGATORIA;
    }
    public String getImagenQr() { return imagenQr; }
    public void setImagenQr(String imagenQr) { this.imagenQr = imagenQr; }
    public boolean isActivo() { return activo; }
    public void setActivo(boolean activo) { this.activo = activo; }
}
