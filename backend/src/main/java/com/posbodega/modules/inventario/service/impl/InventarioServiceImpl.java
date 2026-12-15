package com.posbodega.modules.inventario.service.impl;

import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.common.exception.RecursoNoEncontradoException;
import com.posbodega.common.security.UsuarioActualService;
import com.posbodega.modules.inventario.domain.Inventario;
import com.posbodega.modules.inventario.domain.MovimientoInventario;
import com.posbodega.modules.inventario.dto.InventarioResponseDto;
import com.posbodega.modules.inventario.dto.MovimientoInventarioRequestDto;
import com.posbodega.modules.inventario.dto.MovimientoInventarioResponseDto;
import com.posbodega.modules.inventario.mapper.InventarioMapper;
import com.posbodega.modules.inventario.mapper.MovimientoInventarioMapper;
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

    private static final String TIPO_AJUSTE = "AJUSTE";

    private final InventarioRepository inventarioRepository;
    private final MovimientoInventarioRepository movimientoRepository;
    private final UsuarioActualService usuarioActualService;
    private final InventarioMapper inventarioMapper;
    private final MovimientoInventarioMapper movimientoMapper;

    public InventarioServiceImpl(
            InventarioRepository inventarioRepository,
            MovimientoInventarioRepository movimientoRepository,
            UsuarioActualService usuarioActualService,
            InventarioMapper inventarioMapper,
            MovimientoInventarioMapper movimientoMapper
    ) {
        this.inventarioRepository = inventarioRepository;
        this.movimientoRepository = movimientoRepository;
        this.usuarioActualService = usuarioActualService;
        this.inventarioMapper = inventarioMapper;
        this.movimientoMapper = movimientoMapper;
    }

    @Override
    @Transactional(readOnly = true)
    public List<InventarioResponseDto> listar() {
        return inventarioRepository.findAllByOrderByProducto_NombreAsc().stream()
                .map(inventarioMapper::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<MovimientoInventarioResponseDto> listarMovimientos() {
        return movimientoRepository.findAllByOrderByCreadoEnDesc().stream()
                .map(movimientoMapper::toResponse)
                .toList();
    }

    @Override
    public InventarioResponseDto registrarMovimiento(MovimientoInventarioRequestDto request) {
        String tipo = request.tipo().trim().toUpperCase(Locale.ROOT);
        if (!tipo.equals("ENTRADA") && !tipo.equals("SALIDA") && !tipo.equals(TIPO_AJUSTE)) {
            throw new ReglaNegocioException("El tipo de movimiento debe ser ENTRADA, SALIDA o AJUSTE");
        }
        if (request.cantidad().signum() < 0 || (!tipo.equals(TIPO_AJUSTE) && request.cantidad().signum() == 0)) {
            throw new ReglaNegocioException("La cantidad debe ser mayor que cero, excepto para ajustes de stock a cero");
        }

        Inventario inventario = inventarioRepository.findByProductoIdForUpdate(request.productoId())
                .orElseThrow(() -> new RecursoNoEncontradoException("Inventario de producto", request.productoId()));
        BigDecimal anterior = inventario.getStockActual();
        BigDecimal resultante = switch (tipo) {
            case "ENTRADA" -> anterior.add(request.cantidad());
            case "SALIDA" -> anterior.subtract(request.cantidad());
            case TIPO_AJUSTE -> request.cantidad();
            default -> throw new IllegalStateException("Tipo de movimiento validado incorrectamente");
        };
        BigDecimal cantidadMovimiento = tipo.equals(TIPO_AJUSTE)
                ? request.cantidad().subtract(anterior).abs()
                : request.cantidad();
        if (resultante.signum() < 0) {
            throw new ReglaNegocioException("El movimiento no puede dejar el inventario en negativo");
        }

        inventario.setStockActual(resultante);
        MovimientoInventario movimiento = new MovimientoInventario();
        movimiento.setProducto(inventario.getProducto());
        movimiento.setTipo(tipo);
        movimiento.setCantidad(cantidadMovimiento);
        movimiento.setStockAnterior(anterior);
        movimiento.setStockResultante(resultante);
        movimiento.setMotivo(request.motivo().trim());
        movimiento.setActorKeycloak(usuarioActualService.identidadActual());
        movimientoRepository.save(movimiento);
        return inventarioMapper.toResponse(inventario);
    }
}
