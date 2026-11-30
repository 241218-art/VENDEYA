package com.posbodega.modules.inventario.service.impl;

import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.common.exception.RecursoNoEncontradoException;
import com.posbodega.common.security.UsuarioActualService;
import com.posbodega.modules.inventario.domain.Inventario;
import com.posbodega.modules.inventario.domain.MovimientoInventario;
import com.posbodega.modules.inventario.dto.InventarioResponseDto;
import com.posbodega.modules.inventario.dto.MovimientoInventarioRequestDto;
import com.posbodega.modules.inventario.dto.MovimientoInventarioResponseDto;
import com.posbodega.modules.inventario.repository.InventarioRepository;
import com.posbodega.modules.inventario.repository.MovimientoInventarioRepository;
import com.posbodega.modules.inventario.service.InventarioService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;

@Service
@Transactional
public class InventarioServiceImpl implements InventarioService {

    private final InventarioRepository inventarioRepository;
    private final MovimientoInventarioRepository movimientoRepository;
    private final UsuarioActualService usuarioActualService;

    public InventarioServiceImpl(
            InventarioRepository inventarioRepository,
            MovimientoInventarioRepository movimientoRepository,
            UsuarioActualService usuarioActualService
    ) {
        this.inventarioRepository = inventarioRepository;
        this.movimientoRepository = movimientoRepository;
        this.usuarioActualService = usuarioActualService;
    }

    @Override
    @Transactional(readOnly = true)
    public List<InventarioResponseDto> listar() {
        return inventarioRepository.findAllByOrderByProducto_NombreAsc().stream()
                .map(InventarioServiceImpl::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<MovimientoInventarioResponseDto> listarMovimientos() {
        return movimientoRepository.findAllByOrderByCreadoEnDesc().stream()
                .map(movimiento -> new MovimientoInventarioResponseDto(
                        movimiento.getId(),
                        movimiento.getProducto().getId(),
                        movimiento.getProducto().getCodigo(),
                        movimiento.getProducto().getNombre(),
                        movimiento.getTipo(),
                        movimiento.getCantidad(),
                        movimiento.getStockAnterior(),
                        movimiento.getStockResultante(),
                        movimiento.getMotivo(),
                        movimiento.getVentaId(),
                        movimiento.getActorKeycloak(),
                        movimiento.getCreadoEn()
                ))
                .toList();
    }

    @Override
    public InventarioResponseDto registrarMovimiento(MovimientoInventarioRequestDto request) {
        String tipo = request.tipo().trim().toUpperCase(Locale.ROOT);
        if (!tipo.equals("ENTRADA") && !tipo.equals("SALIDA")) {
            throw new ReglaNegocioException("El tipo de movimiento debe ser ENTRADA o SALIDA");
        }

        Inventario inventario = inventarioRepository.findByProductoIdForUpdate(request.productoId())
                .orElseThrow(() -> new RecursoNoEncontradoException("Inventario de producto", request.productoId()));
        BigDecimal anterior = inventario.getStockActual();
        BigDecimal resultante = tipo.equals("ENTRADA")
                ? anterior.add(request.cantidad())
                : anterior.subtract(request.cantidad());
        if (resultante.signum() < 0) {
            throw new ReglaNegocioException("El movimiento no puede dejar el inventario en negativo");
        }

        inventario.setStockActual(resultante);
        MovimientoInventario movimiento = new MovimientoInventario();
        movimiento.setProducto(inventario.getProducto());
        movimiento.setTipo(tipo);
        movimiento.setCantidad(request.cantidad());
        movimiento.setStockAnterior(anterior);
        movimiento.setStockResultante(resultante);
        movimiento.setMotivo(request.motivo().trim());
        movimiento.setActorKeycloak(usuarioActualService.identidadActual());
        movimientoRepository.save(movimiento);
        return toResponse(inventario);
    }

    private static InventarioResponseDto toResponse(Inventario inventario) {
        return new InventarioResponseDto(
                inventario.getProductoId(),
                inventario.getProducto().getCodigo(),
                inventario.getProducto().getNombre(),
                inventario.getStockActual(),
                inventario.getProducto().getStockMinimo(),
                inventario.getStockActual().compareTo(inventario.getProducto().getStockMinimo()) <= 0,
                inventario.getActualizadoEn()
        );
    }
}
