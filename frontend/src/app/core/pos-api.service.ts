import { inject, Injectable } from '@angular/core';
import {
  ConfiguracionService,
  InventarioService,
  MetodosPagoService,
  ProductosService,
  ReportesService,
  VendedoresService,
  VentasService,
  CategoriasService
} from '../api/services';
import type {
  BusinessConfiguration,
  Category,
  CategoryPatch,
  CategoryRequest,
  InventoryItem,
  InventoryMovement,
  InventoryMovementRequest,
  PaymentMethod,
  PaymentMethodRequest,
  Product,
  ProductPatch,
  ProductRequest,
  Sale,
  SaleRequest,
  SalesReport,
  Seller,
  SellerRequest
} from '../api/models';

export type {
  BusinessConfiguration,
  Category,
  InventoryItem,
  InventoryMovement,
  PaymentMethod,
  Product,
  Sale,
  SalesReport,
  Seller
} from '../api/models';

@Injectable({ providedIn: 'root' })
export class PosApiService {
  private readonly categoriesApi = inject(CategoriasService);
  private readonly productsApi = inject(ProductosService);
  private readonly inventoryApi = inject(InventarioService);
  private readonly sellersApi = inject(VendedoresService);
  private readonly paymentMethodsApi = inject(MetodosPagoService);
  private readonly salesApi = inject(VentasService);
  private readonly configurationApi = inject(ConfiguracionService);
  private readonly reportsApi = inject(ReportesService);

  categories() {
    return this.categoriesApi.listarCategorias();
  }

  createCategory(input: CategoryRequest) {
    return this.categoriesApi.crearCategoria({ body: input });
  }

  updateCategory(id: number, input: CategoryRequest) {
    return this.categoriesApi.actualizarCategoria({ id, body: input });
  }

  setCategoryActive(id: number, activo: boolean) {
    const body: CategoryPatch = { activo };
    return this.categoriesApi.actualizarCategoriaParcial({ id, body });
  }

  products() {
    return this.productsApi.listarProductos();
  }

  productByBarcode(codigoBarras: string) {
    return this.productsApi.buscarProductoPorCodigoBarras({ codigoBarras });
  }

  createProduct(input: ProductRequest) {
    return this.productsApi.crearProducto({ body: input });
  }

  updateProduct(id: number, input: ProductRequest) {
    return this.productsApi.actualizarProducto({ id, body: input });
  }

  setProductActive(id: number, activo: boolean) {
    const body: ProductPatch = { activo };
    return this.productsApi.actualizarProductoParcial({ id, body });
  }

  inventory() {
    return this.inventoryApi.listarInventario();
  }

  inventoryMovements() {
    return this.inventoryApi.listarMovimientosInventario();
  }

  moveInventory(input: InventoryMovementRequest) {
    return this.inventoryApi.registrarMovimientoInventario({ body: input });
  }

  sellers() {
    return this.sellersApi.listarVendedores();
  }

  currentSeller() {
    return this.sellersApi.obtenerVendedorActual();
  }

  createSeller(input: SellerRequest) {
    return this.sellersApi.crearVendedor({ body: input });
  }

  setSellerActive(id: number, activo: boolean) {
    return this.sellersApi.cambiarEstadoVendedor({ id, body: { activo } });
  }

  setPaymentMethodActive(id: number, activo: boolean) {
    return this.paymentMethodsApi.cambiarEstadoMetodoPago({ id, body: { activo } });
  }

  paymentMethods() {
    return this.paymentMethodsApi.listarMetodosPago();
  }

  allPaymentMethods() {
    return this.paymentMethodsApi.listarTodosMetodosPago();
  }

  createPaymentMethod(input: PaymentMethodRequest) {
    return this.paymentMethodsApi.crearMetodoPago({ body: input });
  }

  updatePaymentMethod(id: number, input: PaymentMethodRequest) {
    return this.paymentMethodsApi.actualizarMetodoPago({ id, body: input });
  }

  sales() {
    return this.salesApi.listarVentas();
  }

  createSale(input: SaleRequest) {
    return this.salesApi.crearVenta({ body: input });
  }

  cancelSale(id: number, motivo: string) {
    return this.salesApi.anularVenta({ id, body: { motivo } });
  }

  businessConfiguration() {
    return this.configurationApi.obtenerConfiguracionNegocio();
  }

  saveBusinessConfiguration(input: BusinessConfiguration) {
    return this.configurationApi.guardarConfiguracionNegocio({ body: input });
  }

  salesReport(desde: string, hasta: string) {
    return this.reportsApi.obtenerReporteVentas({ desde, hasta });
  }
}
