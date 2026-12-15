package com.posbodega.modules.venta.service.impl;

import com.posbodega.common.exception.ReglaNegocioException;
import com.posbodega.common.exception.RecursoNoEncontradoException;
import com.posbodega.common.security.UsuarioActualService;
import com.posbodega.modules.cliente.domain.Cliente;
import com.posbodega.modules.cliente.repository.ClienteRepository;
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
import com.posbodega.modules.venta.mapper.VentaMapper;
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
    private static final BigDecimal IGV_RATE = new BigDecimal("0.18");
    private static final String VENTA_RECURSO = "Venta";

    private final VentaRepository ventaRepository;
    private final DetalleVentaRepository detalleRepository;
    private final PagoVentaRepository pagoRepository;
    private final ProductoRepository productoRepository;
    private final InventarioRepository inventarioRepository;
    private final MovimientoInventarioRepository movimientoRepository;
    private final VendedorRepository vendedorRepository;
    private final ClienteRepository clienteRepository;
    private final MetodoPagoRepository metodoPagoRepository;
    private final UsuarioActualService usuarioActualService;
    private final VentaMapper ventaMapper;

    public VentaServiceImpl(
            VentaRepository ventaRepository,
            DetalleVentaRepository detalleRepository,
            PagoVentaRepository pagoRepository,
            ProductoRepository productoRepository,
            InventarioRepository inventarioRepository,
            MovimientoInventarioRepository movimientoRepository,
            VendedorRepository vendedorRepository,
            ClienteRepository clienteRepository,
            MetodoPagoRepository metodoPagoRepository,
            UsuarioActualService usuarioActualService,
            VentaMapper ventaMapper
    ) {
        this.ventaRepository = ventaRepository;
        this.detalleRepository = detalleRepository;
        this.pagoRepository = pagoRepository;
        this.productoRepository = productoRepository;
        this.inventarioRepository = inventarioRepository;
        this.movimientoRepository = movimientoRepository;
        this.vendedorRepository = vendedorRepository;
        this.clienteRepository = clienteRepository;
        this.metodoPagoRepository = metodoPagoRepository;
        this.usuarioActualService = usuarioActualService;
        this.ventaMapper = ventaMapper;
    }

    @Override
    public VentaResponseDto crear(VentaRequestDto request) {
        Vendedor vendedor = usuarioActualService.esAdministrador()
                ? vendedorRepository.findById(request.vendedorId())
                        .filter(Vendedor::isActivo)
                        .orElseThrow(() -> new RecursoNoEncontradoException("Vendedor activo", request.vendedorId()))
                : usuarioActualService.obtenerVendedorActual();

        LineasCalculadas calculoLineas = calcularLineas(request.detalles());
        List<LineaCalculada> lineas = calculoLineas.lineas();
        BigDecimal subtotal = calculoLineas.subtotal();
        BigDecimal descuento = request.descuento().setScale(2, RoundingMode.HALF_UP);
        if (descuento.compareTo(subtotal) > 0) {
            throw new ReglaNegocioException("El descuento no puede ser mayor que el subtotal");
        }
        BigDecimal baseImponible = subtotal.subtract(descuento).setScale(2, RoundingMode.HALF_UP);
        BigDecimal impuesto = baseImponible.multiply(IGV_RATE).setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = baseImponible.add(impuesto).setScale(2, RoundingMode.HALF_UP);
        validarPagos(request.pagos(), total);

        Venta venta = new Venta();
        venta.setNumeroComprobante(generarNumeroComprobante());
        venta.setFechaVenta(Instant.now());
        venta.setVendedor(vendedor);
        venta.setCliente(obtenerCliente(request.clienteId()));
        venta.setSubtotal(subtotal);
        venta.setDescuento(descuento);
        venta.setImpuesto(impuesto);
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
            detalle.setCostoUnitario(producto.getPrecioCompra() == null
                    ? ZERO
                    : producto.getPrecioCompra().setScale(2, RoundingMode.HALF_UP));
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
                ? ventaRepository.findById(id).orElseThrow(() -> new RecursoNoEncontradoException(VENTA_RECURSO, id))
                : ventaRepository.findByIdAndVendedor_Id(
                        id,
                        usuarioActualService.obtenerVendedorActual().getId()
                ).orElseThrow(() -> new RecursoNoEncontradoException(VENTA_RECURSO, id));
        return cargarRespuesta(venta.getId());
    }

    @Override
    public VentaResponseDto anular(Long id, AnularVentaRequestDto request) {
        Venta venta = ventaRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new RecursoNoEncontradoException(VENTA_RECURSO, id));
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

    private LineasCalculadas calcularLineas(List<VentaRequestDto.LineaVentaRequestDto> detalles) {
        Set<Long> productosIncluidos = new HashSet<>();
        List<LineaCalculada> lineas = new ArrayList<>();
        BigDecimal subtotal = ZERO;
        for (VentaRequestDto.LineaVentaRequestDto linea : detalles.stream()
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
        return new LineasCalculadas(lineas, subtotal.setScale(2, RoundingMode.HALF_UP));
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
                .orElseThrow(() -> new RecursoNoEncontradoException(VENTA_RECURSO, id));
        List<DetalleVenta> detalleEntities = detalleRepository.findByVenta_IdOrderByIdAsc(id);
        List<VentaResponseDto.DetalleResponseDto> detalles = detalleEntities.stream()
                .map(ventaMapper::toDetalleResponse)
                .toList();
        List<VentaResponseDto.PagoResponseDto> pagos = pagoRepository
                .findByVenta_IdOrderByIdAsc(id).stream()
                .map(ventaMapper::toPagoResponse)
                .toList();
        BigDecimal ganancia = "COMPLETADA".equals(venta.getEstado())
                ? calcularGanancia(detalleEntities)
                : ZERO;
        return ventaMapper.toResponse(venta, detalles, pagos, ganancia);
    }

    private static BigDecimal calcularGanancia(List<DetalleVenta> detalles) {
        return detalles.stream()
                .map(detalle -> {
                    BigDecimal costoUnitario = detalle.getCostoUnitario() == null
                            ? ZERO
                            : detalle.getCostoUnitario();
                    return detalle.getSubtotal().subtract(costoUnitario.multiply(detalle.getCantidad()));
                })
                .reduce(ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
    }

    private static Long detalleProductId(DetalleVenta detalle) {
        return detalle.getProductoId();
    }

    private Cliente obtenerCliente(Long clienteId) {
        return clienteId == null
                ? clienteRepository.findFirstByConsumidorFinalTrue()
                        .orElseThrow(() -> new RecursoNoEncontradoException("Cliente general"))
                : clienteRepository.findById(clienteId)
                        .orElseThrow(() -> new RecursoNoEncontradoException("Cliente", clienteId));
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

    private record LineasCalculadas(List<LineaCalculada> lineas, BigDecimal subtotal) { }
}
