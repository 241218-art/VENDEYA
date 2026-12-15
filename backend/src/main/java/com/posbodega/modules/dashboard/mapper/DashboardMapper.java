package com.posbodega.modules.dashboard.mapper;

import com.posbodega.modules.dashboard.dto.DashboardResponseDto;
import com.posbodega.modules.venta.domain.Venta;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface DashboardMapper {

    @Mapping(target = "id", source = "id")
    @Mapping(target = "numeroComprobante", source = "numeroComprobante")
    @Mapping(target = "fechaVenta", source = "fechaVenta")
    @Mapping(
            target = "vendedor",
            expression = "java(venta.getVendedor().getNombres() + \" \" + venta.getVendedor().getApellidos())"
    )
    @Mapping(target = "total", source = "total")
    @Mapping(target = "estado", source = "estado")
    DashboardResponseDto.VentaRecienteDto toRecent(Venta venta);
}
