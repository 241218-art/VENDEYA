import { inject, Injectable } from '@angular/core';
import {
  CategoriasService,
  ConfiguracionService,
  DashboardService,
  InventarioService,
  MetodosPagoService,
  ProductosService,
  ReportesService,
  SolicitudesDeProductosService,
  VendedoresService,
  VentasService
} from '../generated-api/api/api';
import type {
  AnularVentaRequestDto,
  CategoriaPatchDto,
  CategoriaRequestDto,
  CategoriaResponseDto,
  ConfiguracionNegocioDto,
  EstadoMetodoPagoRequest,
  EstadoSolicitudProductoRequestDto,
  EstadoVendedorRequest,
  InventarioResponseDto,
  MetodoPagoRequestDto,
  MetodoPagoResponseDto,
  MovimientoInventarioRequestDto,
  MovimientoInventarioResponseDto,
  ProductoPatchDto,
  ProductoRequestDto,
  ProductoResponseDto,
  ReporteVentasResponseDto,
  SolicitudProductoRecibidaDto,
  SolicitudProductoRequestDto,
  SolicitudProductoResponseDto,
  VendedorRequestDto,
  VendedorResponseDto,
  VentaRequestDto,
  VentaResponseDto
} from '../generated-api/model/models';

export type BusinessConfiguration = ConfiguracionNegocioDto;
export type Category = CategoriaResponseDto;
export type CategoryPatch = CategoriaPatchDto;
export type CategoryRequest = CategoriaRequestDto;
export type InventoryItem = InventarioResponseDto;
export type InventoryMovement = MovimientoInventarioResponseDto;
export type InventoryMovementRequest = MovimientoInventarioRequestDto;
export type PaymentMethod = MetodoPagoResponseDto;
export type PaymentMethodRequest = MetodoPagoRequestDto;
export type PaymentReferenceMode = 'NO_REQUERIDA' | 'OPCIONAL' | 'OBLIGATORIA';
export type Product = ProductoResponseDto;
export type ProductPatch = ProductoPatchDto;
export type ProductRequest = ProductoRequestDto;
export type ProductRegistrationRequest = SolicitudProductoResponseDto;
export type ProductRegistrationReceipt = SolicitudProductoRecibidaDto;
export type ProductRegistrationRequestState = EstadoSolicitudProductoRequestDto['estado'];
export type Sale = VentaResponseDto;
export type SaleRequest = VentaRequestDto;
export type SalesReport = ReporteVentasResponseDto;
export type Seller = VendedorResponseDto;
export type SellerRequest = VendedorRequestDto;

export interface SalesReportFilters {
  desde?: string;
  hasta?: string;
  vendedorId?: number;
  clienteId?: number;
  metodoPagoId?: number;
  estado?: string;
  productoId?: number;
}

@Injectable({ providedIn: 'root' })
export class PosApiService {
  private readonly categoriesApi = inject(CategoriasService);
  private readonly dashboardApi = inject(DashboardService);
  private readonly productsApi = inject(ProductosService);
  private readonly inventoryApi = inject(InventarioService);
  private readonly sellersApi = inject(VendedoresService);
  private readonly paymentMethodsApi = inject(MetodosPagoService);
  private readonly salesApi = inject(VentasService);
  private readonly configurationApi = inject(ConfiguracionService);
  private readonly reportsApi = inject(ReportesService);
  private readonly productRequestsApi = inject(SolicitudesDeProductosService);

  categories() {
    return this.categoriesApi.listarCategorias();
  }

  createCategory(input: CategoryRequest) {
    return this.categoriesApi.crearCategoria(input);
  }

  updateCategory(id: number, input: CategoryRequest) {
    return this.categoriesApi.actualizarCategoria(id, input);
  }

  setCategoryActive(id: number, activo: boolean) {
    const body: CategoryPatch = { activo };
    return this.categoriesApi.actualizarCategoriaParcial(id, body);
  }

  products() {
    return this.productsApi.listarProductos();
  }

  productByBarcode(codigoBarras: string) {
    return this.productsApi.buscarProductoPorCodigoBarras(codigoBarras);
  }

  requestProductRegistration(codigoBarras: string) {
    const body: SolicitudProductoRequestDto = { codigoBarras };
    return this.productRequestsApi.solicitarRegistroProducto(body);
  }

  requestProductRegistrationByName(nombreSugerido: string) {
    const body: SolicitudProductoRequestDto = { nombreSugerido };
    return this.productRequestsApi.solicitarRegistroProducto(body);
  }

  pendingProductRegistrationRequests() {
    return this.productRequestsApi.listarSolicitudesProductoPendientes();
  }

  updateProductRegistrationRequest(id: number, estado: ProductRegistrationRequestState) {
    const body: EstadoSolicitudProductoRequestDto = { estado };
    return this.productRequestsApi.cambiarEstadoSolicitudProducto(id, body);
  }

  createProduct(input: ProductRequest) {
    return this.productsApi.crearProducto(input);
  }

  updateProduct(id: number, input: ProductRequest) {
    return this.productsApi.actualizarProducto(id, input);
  }

  setProductActive(id: number, activo: boolean) {
    const body: ProductPatch = { activo };
    return this.productsApi.actualizarProductoParcial(id, body);
  }

  inventory() {
    return this.inventoryApi.listarInventario();
  }

  inventoryMovements() {
    return this.inventoryApi.listarMovimientosInventario();
  }

  moveInventory(input: InventoryMovementRequest) {
    return this.inventoryApi.registrarMovimientoInventario(input);
  }

  sellers() {
    return this.sellersApi.listarVendedores();
  }

  currentSeller() {
    return this.sellersApi.obtenerVendedorActual();
  }

  createSeller(input: SellerRequest) {
    return this.sellersApi.crearVendedor(input);
  }

  sendSellerInvitation(id: number) {
    return this.sellersApi.enviarInvitacionVendedor(id);
  }

  setSellerActive(id: number, activo: boolean) {
    const body: EstadoVendedorRequest = { activo };
    return this.sellersApi.cambiarEstadoVendedor(id, body);
  }

  setPaymentMethodActive(id: number, activo: boolean) {
    const body: EstadoMetodoPagoRequest = { activo };
    return this.paymentMethodsApi.cambiarEstadoMetodoPago(id, body);
  }

  paymentMethods() {
    return this.paymentMethodsApi.listarMetodosPago();
  }

  allPaymentMethods() {
    return this.paymentMethodsApi.listarTodosMetodosPago();
  }

  createPaymentMethod(input: PaymentMethodRequest) {
    return this.paymentMethodsApi.crearMetodoPago(input);
  }

  updatePaymentMethod(id: number, input: PaymentMethodRequest) {
    return this.paymentMethodsApi.actualizarMetodoPago(id, input);
  }

  sales() {
    return this.salesApi.listarVentas();
  }

  createSale(input: SaleRequest) {
    return this.salesApi.crearVenta(input);
  }

  cancelSale(id: number, motivo: string) {
    const body: AnularVentaRequestDto = { motivo };
    return this.salesApi.anularVenta(id, body);
  }

  businessConfiguration() {
    return this.configurationApi.obtenerConfiguracionNegocio();
  }

  saveBusinessConfiguration(input: BusinessConfiguration) {
    return this.configurationApi.guardarConfiguracionNegocio(input);
  }

  dashboard() {
    return this.dashboardApi.obtenerDashboard();
  }

  salesReport(filters: SalesReportFilters) {
    return this.reportsApi.obtenerReporteVentas(
      filters.desde,
      filters.hasta,
      filters.vendedorId,
      filters.clienteId,
      filters.metodoPagoId,
      filters.estado,
      filters.productoId
    );
  }
}
