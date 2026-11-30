package com.posbodega.modules.venta.service.impl;

import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.common.exception.RecursoNoEncontradoException;
import com.posbodega.common.security.UsuarioActualService;
import com.posbodega.modules.inventario.domain.Inventario;
import com.posbodega.modules.inventario.domain.MovimientoInventario;
import com.posbodega.modules.inventario.repository.InventarioRepository;
import com.posbodega.modules.inventario.repository.MovimientoInventarioRepository;
import com.posbodega.modules.producto.domain.Producto;
import com.posbodega.modules.producto.repository.ProductoRepository;
import com.posbodega.modules.venta.domain.DetalleVenta;
import com.posbodega.modules.venta.domain.PagoVenta;
import com.posbodega.modules.venta.domain.Venta;
import com.posbodega.modules.venta.dto.AnularVentaRequestDto;
import com.posbodega.modules.venta.dto.VentaRequestDto;
import com.posbodega.modules.venta.dto.VentaResponseDto;
import com.posbodega.modules.venta.repository.DetalleVentaRepository;
import com.posbodega.modules.venta.repository.PagoVentaRepository;
import com.posbodega.modules.venta.repository.VentaRepository;
import com.posbodega.modules.venta.service.VentaService;
import com.posbodega.modules.vendedor.domain.MetodoPago;
import com.posbodega.modules.vendedor.domain.Vendedor;
import com.posbodega.modules.vendedor.repository.MetodoPagoRepository;
import com.posbodega.modules.vendedor.repository.VendedorRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@Transactional
public class VentaServiceImpl implements VentaService {

    private static final BigDecimal ZERO = new BigDecimal("0.00");

    private final VentaRepository ventaRepository;
    private final DetalleVentaRepository detalleRepository;
    private final PagoVentaRepository pagoRepository;
    private final ProductoRepository productoRepository;
    private final InventarioRepository inventarioRepository;
    private final MovimientoInventarioRepository movimientoRepository;
    private final VendedorRepository vendedorRepository;
    private final MetodoPagoRepository metodoPagoRepository;
    private final UsuarioActualService usuarioActualService;

    public VentaServiceImpl(
            VentaRepository ventaRepository,
            DetalleVentaRepository detalleRepository,
            PagoVentaRepository pagoRepository,
            ProductoRepository productoRepository,
            InventarioRepository inventarioRepository,
            MovimientoInventarioRepository movimientoRepository,
            VendedorRepository vendedorRepository,
            MetodoPagoRepository metodoPagoRepository,
            UsuarioActualService usuarioActualService
    ) {
        this.ventaRepository = ventaRepository;
        this.detalleRepository = detalleRepository;
        this.pagoRepository = pagoRepository;
        this.productoRepository = productoRepository;
        this.inventarioRepository = inventarioRepository;
        this.movimientoRepository = movimientoRepository;
        this.vendedorRepository = vendedorRepository;
        this.metodoPagoRepository = metodoPagoRepository;
        this.usuarioActualService = usuarioActualService;
    }

    @Override
    public VentaResponseDto crear(VentaRequestDto request) {
        Vendedor vendedor = usuarioActualService.esAdministrador()
                ? vendedorRepository.findById(request.vendedorId())
                        .filter(Vendedor::isActivo)
                        .orElseThrow(() -> new RecursoNoEncontradoException("Vendedor activo", request.vendedorId()))
                : usuarioActualService.obtenerVendedorActual();

        Set<Long> productosIncluidos = new HashSet<>();
        List<LineaCalculada> lineas = new ArrayList<>();
        BigDecimal subtotal = ZERO;
        for (VentaRequestDto.LineaVentaRequestDto linea : request.detalles().stream()
                .sorted(java.util.Comparator.comparing(VentaRequestDto.LineaVentaRequestDto::productoId))
                .toList()) {
            if (!productosIncluidos.add(linea.productoId())) {
                throw new ReglaNegocioException("No repitas un producto en los detalles de la venta");
            }
            Producto producto = productoRepository.findById(linea.productoId())
                    .filter(Producto::isActivo)
                    .orElseThrow(() -> new RecursoNoEncontradoException("Producto activo", linea.productoId()));
            Inventario inventario = inventarioRepository.findByProductoIdForUpdate(producto.getId())
                    .orElseThrow(() -> new RecursoNoEncontradoException("Inventario de producto", producto.getId()));
            if (inventario.getStockActual().compareTo(linea.cantidad()) < 0) {
                throw new ReglaNegocioException(
                        "Stock insuficiente para el producto " + producto.getNombre()
                                + "; disponible: " + inventario.getStockActual()
                );
            }

            BigDecimal importe = producto.getPrecioVenta()
                    .multiply(linea.cantidad())
                    .setScale(2, RoundingMode.HALF_UP);
            lineas.add(new LineaCalculada(producto, inventario, linea.cantidad(), importe));
            subtotal = subtotal.add(importe);
        }

        subtotal = subtotal.setScale(2, RoundingMode.HALF_UP);
        BigDecimal descuento = request.descuento().setScale(2, RoundingMode.HALF_UP);
        if (descuento.compareTo(subtotal) > 0) {
            throw new ReglaNegocioException("El descuento no puede ser mayor que el subtotal");
        }
        BigDecimal total = subtotal.subtract(descuento).setScale(2, RoundingMode.HALF_UP);
        validarPagos(request.pagos(), total);

        Venta venta = new Venta();
        venta.setNumeroComprobante(generarNumeroComprobante());
        venta.setFechaVenta(Instant.now());
        venta.setVendedor(vendedor);
        venta.setSubtotal(subtotal);
        venta.setDescuento(descuento);
        venta.setImpuesto(ZERO);
        venta.setTotal(total);
        venta = ventaRepository.saveAndFlush(venta);

        for (LineaCalculada linea : lineas) {
            Producto producto = linea.producto();
            DetalleVenta detalle = new DetalleVenta();
            detalle.setVenta(venta);
            detalle.setProducto(producto);
            detalle.setCodigoProducto(producto.getCodigo());
            detalle.setNombreProducto(producto.getNombre());
            detalle.setPrecioUnitario(producto.getPrecioVenta());
            detalle.setCantidad(linea.cantidad());
            detalle.setDescuento(ZERO);
            detalle.setSubtotal(linea.importe());
            detalleRepository.save(detalle);

            BigDecimal anterior = linea.inventario().getStockActual();
            BigDecimal resultante = anterior.subtract(linea.cantidad());
            linea.inventario().setStockActual(resultante);
            registrarMovimiento(
                    producto,
                    "SALIDA",
                    linea.cantidad(),
                    anterior,
                    resultante,
                    "Venta " + venta.getNumeroComprobante(),
                    venta.getId()
            );
        }

        for (VentaRequestDto.PagoVentaRequestDto pagoRequest : request.pagos()) {
            MetodoPago metodoPago = metodoPagoRepository.findById(pagoRequest.metodoPagoId())
                    .filter(MetodoPago::isActivo)
                    .orElseThrow(() -> new RecursoNoEncontradoException("Método de pago activo", pagoRequest.metodoPagoId()));
            if (metodoPago.isRequiereReferencia()
                    && (pagoRequest.referencia() == null || pagoRequest.referencia().isBlank())) {
                throw new ReglaNegocioException("El método de pago " + metodoPago.getNombre() + " requiere referencia");
            }
            PagoVenta pago = new PagoVenta();
            pago.setVenta(venta);
            pago.setMetodoPago(metodoPago);
            pago.setMonto(pagoRequest.monto().setScale(2, RoundingMode.HALF_UP));
            pago.setReferencia(pagoRequest.referencia() == null ? null : pagoRequest.referencia().trim());
            pagoRepository.save(pago);
        }

        return cargarRespuesta(venta.getId());
    }

    @Override
    @Transactional(readOnly = true)
    public List<VentaResponseDto> listar() {
        List<Venta> ventas = usuarioActualService.esAdministrador()
                ? ventaRepository.findAllByOrderByFechaVentaDesc()
                : ventaRepository.findByVendedor_IdOrderByFechaVentaDesc(
                        usuarioActualService.obtenerVendedorActual().getId()
                );
        return ventas.stream()
                .map(venta -> cargarRespuesta(venta.getId()))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public VentaResponseDto buscarPorId(Long id) {
        Venta venta = usuarioActualService.esAdministrador()
                ? ventaRepository.findById(id).orElseThrow(() -> new RecursoNoEncontradoException("Venta", id))
                : ventaRepository.findByIdAndVendedor_Id(
                        id,
                        usuarioActualService.obtenerVendedorActual().getId()
                ).orElseThrow(() -> new RecursoNoEncontradoException("Venta", id));
        return cargarRespuesta(venta.getId());
    }

    @Override
    public VentaResponseDto anular(Long id, AnularVentaRequestDto request) {
        Venta venta = ventaRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Venta", id));
        if (!"COMPLETADA".equals(venta.getEstado())) {
            throw new ReglaNegocioException("Solo se pueden anular ventas completadas");
        }

        for (DetalleVenta detalle : detalleRepository.findByVenta_IdOrderByIdAsc(id)) {
            Inventario inventario = inventarioRepository.findByProductoIdForUpdate(detalleProductId(detalle))
                    .orElseThrow(() -> new RecursoNoEncontradoException(
                            "Inventario de producto", detalleProductId(detalle)
                    ));
            BigDecimal anterior = inventario.getStockActual();
            BigDecimal resultante = anterior.add(detalle.getCantidad());
            inventario.setStockActual(resultante);
            registrarMovimiento(
                    productoRepository.findById(detalleProductId(detalle))
                            .orElseThrow(() -> new RecursoNoEncontradoException("Producto", detalleProductId(detalle))),
                    "ENTRADA",
                    detalle.getCantidad(),
                    anterior,
                    resultante,
                    "Anulación de venta " + venta.getNumeroComprobante(),
                    venta.getId()
            );
        }

        venta.setEstado("ANULADA");
        venta.setMotivoAnulacion(request.motivo().trim());
        return cargarRespuesta(id);
    }

    private void validarPagos(List<VentaRequestDto.PagoVentaRequestDto> pagos, BigDecimal total) {
        BigDecimal suma = pagos.stream()
                .map(VentaRequestDto.PagoVentaRequestDto::monto)
                .reduce(ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        if (suma.compareTo(total) != 0) {
            throw new ReglaNegocioException("La suma de los pagos debe ser igual al total de la venta");
        }
        for (VentaRequestDto.PagoVentaRequestDto pago : pagos) {
            MetodoPago metodo = metodoPagoRepository.findById(pago.metodoPagoId())
                    .filter(MetodoPago::isActivo)
                    .orElseThrow(() -> new RecursoNoEncontradoException("Método de pago activo", pago.metodoPagoId()));
            if (metodo.isRequiereReferencia() && (pago.referencia() == null || pago.referencia().isBlank())) {
                throw new ReglaNegocioException("El método de pago " + metodo.getNombre() + " requiere referencia");
            }
        }
    }

    private void registrarMovimiento(
            Producto producto,
            String tipo,
            BigDecimal cantidad,
            BigDecimal anterior,
            BigDecimal resultante,
            String motivo,
            Long ventaId
    ) {
        MovimientoInventario movimiento = new MovimientoInventario();
        movimiento.setProducto(producto);
        movimiento.setTipo(tipo);
        movimiento.setCantidad(cantidad);
        movimiento.setStockAnterior(anterior);
        movimiento.setStockResultante(resultante);
        movimiento.setMotivo(motivo);
        movimiento.setVentaId(ventaId);
        movimiento.setActorKeycloak(usuarioActualService.identidadActual());
        movimientoRepository.save(movimiento);
    }

    private VentaResponseDto cargarRespuesta(Long id) {
        Venta venta = ventaRepository.findById(id)
                .orElseThrow(() -> new RecursoNoEncontradoException("Venta", id));
        List<VentaResponseDto.DetalleResponseDto> detalles = detalleRepository
                .findByVenta_IdOrderByIdAsc(id).stream()
                .map(detalle -> new VentaResponseDto.DetalleResponseDto(
                        detalle.getCodigoProducto(),
                        detalle.getNombreProducto(),
                        detalle.getPrecioUnitario(),
                        detalle.getCantidad(),
                        detalle.getDescuento(),
                        detalle.getSubtotal()
                ))
                .toList();
        List<VentaResponseDto.PagoResponseDto> pagos = pagoRepository
                .findByVenta_IdOrderByIdAsc(id).stream()
                .map(pago -> new VentaResponseDto.PagoResponseDto(
                        pago.getMetodoPagoNombre(),
                        pago.getMonto(),
                        pago.getReferencia()
                ))
                .toList();
        Vendedor vendedor = venta.getVendedor();
        return new VentaResponseDto(
                venta.getId(),
                venta.getNumeroComprobante(),
                venta.getFechaVenta(),
                vendedor.getId(),
                vendedor.getNombres() + " " + vendedor.getApellidos(),
                venta.getSubtotal(),
                venta.getDescuento(),
                venta.getImpuesto(),
                venta.getTotal(),
                venta.getEstado(),
                venta.getMotivoAnulacion(),
                detalles,
                pagos
        );
    }

    private static Long detalleProductId(DetalleVenta detalle) {
        return detalle.getProductoId();
    }

    private static String generarNumeroComprobante() {
        String fecha = LocalDate.now(ZoneId.of("America/Lima"))
                .format(DateTimeFormatter.BASIC_ISO_DATE);
        return "VTA-" + fecha + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }

    private record LineaCalculada(
            Producto producto,
            Inventario inventario,
            BigDecimal cantidad,
            BigDecimal importe
    ) { }
}
