package com.posbodega.modules.producto.service;

import com.posbodega.common.exception.RecursoNoEncontradoException;
import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.modules.producto.domain.EstadoSolicitudProducto;
import com.posbodega.modules.producto.domain.SolicitudProducto;
import com.posbodega.modules.producto.dto.SolicitudProductoRecibidaDto;
import com.posbodega.modules.producto.dto.SolicitudProductoResponseDto;
import com.posbodega.modules.producto.repository.ProductoRepository;
import com.posbodega.modules.producto.repository.SolicitudProductoRepository;
import com.posbodega.modules.vendedor.domain.Vendedor;
import com.posbodega.modules.vendedor.repository.VendedorRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class SolicitudProductoService {

    private final SolicitudProductoRepository solicitudes;
    private final ProductoRepository productos;
    private final VendedorRepository vendedores;

    public SolicitudProductoService(
            SolicitudProductoRepository solicitudes,
            ProductoRepository productos,
            VendedorRepository vendedores
    ) {
        this.solicitudes = solicitudes;
        this.productos = productos;
        this.vendedores = vendedores;
    }

    public SolicitudProductoRecibidaDto registrar(
            String rawBarcode,
            String rawSuggestedName,
            String identidadKeycloak
    ) {
        String codigoBarras = rawBarcode == null ? "" : rawBarcode.trim();
        String nombreSugerido = rawSuggestedName == null ? "" : rawSuggestedName.trim();
        if (codigoBarras.isEmpty() && nombreSugerido.isEmpty()) {
            throw new ReglaNegocioException("Indica el código de barras o el nombre del producto.");
        }
        if (!codigoBarras.isEmpty() && productos.findByCodigoBarrasAndActivoTrue(codigoBarras).isPresent()) {
            throw new ReglaNegocioException("El producto ya está registrado con ese código de barras.");
        }

        Vendedor vendedor = vendedores.findByIdentidadKeycloak(identidadKeycloak)
                .filter(Vendedor::isActivo)
                .orElseThrow(() -> new ReglaNegocioException("No se encontró un vendedor activo para esta cuenta."));

        SolicitudProducto existente = !codigoBarras.isEmpty()
                ? solicitudes.findFirstByCodigoBarrasAndEstadoOrderByCreadoEnAsc(
                        codigoBarras, EstadoSolicitudProducto.PENDIENTE
                ).orElse(null)
                : solicitudes.findFirstByNombreSugeridoIgnoreCaseAndEstadoOrderByCreadoEnAsc(
                        nombreSugerido, EstadoSolicitudProducto.PENDIENTE
                ).orElse(null);
        if (existente != null) {
            return new SolicitudProductoRecibidaDto(
                    codigoBarras,
                    nombreSugerido,
                    EstadoSolicitudProducto.PENDIENTE,
                    true
            );
        }

        SolicitudProducto solicitud = new SolicitudProducto();
        solicitud.setCodigoBarras(codigoBarras.isEmpty() ? null : codigoBarras);
        solicitud.setNombreSugerido(nombreSugerido.isEmpty() ? null : nombreSugerido);
        solicitud.setVendedor(vendedor);
        solicitud.setEstado(EstadoSolicitudProducto.PENDIENTE);
        solicitudes.save(solicitud);
        return new SolicitudProductoRecibidaDto(
                codigoBarras,
                nombreSugerido,
                EstadoSolicitudProducto.PENDIENTE,
                false
        );
    }

    @Transactional(readOnly = true)
    public List<SolicitudProductoResponseDto> listarPendientes() {
        return solicitudes.findByEstadoOrderByCreadoEnAsc(EstadoSolicitudProducto.PENDIENTE).stream()
                .map(this::toResponse)
                .toList();
    }

    public SolicitudProductoResponseDto cambiarEstado(Long id, EstadoSolicitudProducto estado) {
        if (estado == EstadoSolicitudProducto.PENDIENTE) {
            throw new ReglaNegocioException("La solicitud solo puede marcarse como atendida o rechazada.");
        }
        SolicitudProducto solicitud = solicitudes.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Solicitud de producto", id));
        if (solicitud.getEstado() != EstadoSolicitudProducto.PENDIENTE) {
            throw new ReglaNegocioException("La solicitud ya fue atendida o rechazada.");
        }
        solicitud.setEstado(estado);
        return toResponse(solicitudes.save(solicitud));
    }

    private SolicitudProductoResponseDto toResponse(SolicitudProducto solicitud) {
        Vendedor vendedor = solicitud.getVendedor();
        return new SolicitudProductoResponseDto(
                solicitud.getId(),
                solicitud.getCodigoBarras(),
                solicitud.getNombreSugerido(),
                solicitud.getEstado(),
                vendedor.getNombres() + " " + vendedor.getApellidos(),
                vendedor.getCorreo(),
                solicitud.getCreadoEn()
        );
    }
}
