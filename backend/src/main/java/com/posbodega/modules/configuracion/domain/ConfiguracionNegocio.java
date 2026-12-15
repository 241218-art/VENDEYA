package com.posbodega.modules.configuracion.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "configuracion_negocio")
public class ConfiguracionNegocio {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String nombre;

    @Column(name = "identificacion_fiscal", length = 30)
    private String identificacionFiscal;

    @Column(length = 300)
    private String direccion;

    @Column(length = 30)
    private String telefono;

    @Column(length = 254)
    private String correo;

    @Column(nullable = false, length = 3)
    private String moneda = "PEN";

    @Column(name = "simbolo_moneda", nullable = false, length = 12)
    private String simboloMoneda = "S/";

    @Column(name = "mensaje_pie_ticket", length = 500)
    private String mensajePieTicket;

    @Column(name = "tamano_papel", nullable = false, length = 2)
    private String tamanoPapel = "58";

    @Column(name = "actualizado_en", nullable = false, insertable = false, updatable = false)
    private Instant actualizadoEn;

    public String getNombre() { return nombre; }
    public void setNombre(String nombre) { this.nombre = nombre; }
    public String getIdentificacionFiscal() { return identificacionFiscal; }
    public void setIdentificacionFiscal(String identificacionFiscal) { this.identificacionFiscal = identificacionFiscal; }
    public String getDireccion() { return direccion; }
    public void setDireccion(String direccion) { this.direccion = direccion; }
    public String getTelefono() { return telefono; }
    public void setTelefono(String telefono) { this.telefono = telefono; }
    public String getCorreo() { return correo; }
    public void setCorreo(String correo) { this.correo = correo; }
    public String getMoneda() { return moneda; }
    public void setMoneda(String moneda) { this.moneda = moneda; }
    public String getSimboloMoneda() { return simboloMoneda; }
    public void setSimboloMoneda(String simboloMoneda) { this.simboloMoneda = simboloMoneda; }
    public String getMensajePieTicket() { return mensajePieTicket; }
    public void setMensajePieTicket(String mensajePieTicket) { this.mensajePieTicket = mensajePieTicket; }
    public String getTamanoPapel() { return tamanoPapel; }
    public void setTamanoPapel(String tamanoPapel) { this.tamanoPapel = tamanoPapel; }
    public Instant getActualizadoEn() { return actualizadoEn; }
}
