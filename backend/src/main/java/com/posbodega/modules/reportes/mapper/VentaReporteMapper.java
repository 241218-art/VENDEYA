package com.posbodega.modules.reportes.mapper;

import com.posbodega.modules.reportes.dto.ReporteVentasResponseDto;
import com.posbodega.modules.venta.domain.Venta;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface VentaReporteMapper {

    @Mapping(target = "id", source = "id")
    @Mapping(target = "numeroComprobante", source = "numeroComprobante")
    @Mapping(target = "fechaVenta", source = "fechaVenta")
    @Mapping(target = "vendedorId", source = "vendedor.id")
    @Mapping(
            target = "vendedor",
            expression = "java(venta.getVendedor().getNombres() + \" \" + venta.getVendedor().getApellidos())"
    )
    @Mapping(target = "clienteId", source = "cliente.id")
    @Mapping(target = "cliente", source = "cliente.nombre")
    @Mapping(target = "total", source = "total")
    @Mapping(target = "estado", source = "estado")
    ReporteVentasResponseDto.VentaReporteDto toReporte(Venta venta);
}
