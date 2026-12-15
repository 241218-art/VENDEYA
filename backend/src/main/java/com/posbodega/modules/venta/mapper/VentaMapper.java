package com.posbodega.modules.venta.mapper;

import com.posbodega.modules.venta.domain.DetalleVenta;
import com.posbodega.modules.venta.domain.PagoVenta;
import com.posbodega.modules.venta.domain.Venta;
import com.posbodega.modules.venta.dto.VentaResponseDto;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

import java.util.List;

@Mapper(componentModel = "spring")
public interface VentaMapper {

    @Mapping(target = "id", source = "venta.id")
    @Mapping(target = "numeroComprobante", source = "venta.numeroComprobante")
    @Mapping(target = "fechaVenta", source = "venta.fechaVenta")
    @Mapping(target = "vendedorId", source = "venta.vendedor.id")
    @Mapping(
            target = "vendedor",
            expression = "java(venta.getVendedor().getNombres() + \" \" + venta.getVendedor().getApellidos())"
    )
    @Mapping(target = "clienteId", source = "venta.cliente.id")
    @Mapping(target = "cliente", source = "venta.cliente.nombre")
    @Mapping(target = "subtotal", source = "venta.subtotal")
    @Mapping(target = "descuento", source = "venta.descuento")
    @Mapping(target = "impuesto", source = "venta.impuesto")
    @Mapping(target = "total", source = "venta.total")
    @Mapping(target = "ganancia", source = "ganancia")
    @Mapping(target = "estado", source = "venta.estado")
    @Mapping(target = "motivoAnulacion", source = "venta.motivoAnulacion")
    @Mapping(target = "detalles", source = "detalles")
    @Mapping(target = "pagos", source = "pagos")
    VentaResponseDto toResponse(
            Venta venta,
            List<VentaResponseDto.DetalleResponseDto> detalles,
            List<VentaResponseDto.PagoResponseDto> pagos,
            java.math.BigDecimal ganancia
    );

    @Mapping(target = "codigo", source = "codigoProducto")
    @Mapping(target = "producto", source = "nombreProducto")
    VentaResponseDto.DetalleResponseDto toDetalleResponse(DetalleVenta detalle);

    @Mapping(target = "metodoPago", source = "metodoPagoNombre")
    VentaResponseDto.PagoResponseDto toPagoResponse(PagoVenta pago);
}
