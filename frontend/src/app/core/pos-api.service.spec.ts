import { TestBed } from '@angular/core/testing';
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
import { PosApiService } from './pos-api.service';

describe('PosApiService', () => {
  let service: PosApiService;
  let apis: Record<string, Record<string, ReturnType<typeof vi.fn>>>;

  beforeEach(() => {
    apis = {
      categories: {
        listarCategorias: vi.fn(), crearCategoria: vi.fn(), actualizarCategoria: vi.fn(),
        actualizarCategoriaParcial: vi.fn()
      },
      configuration: { obtenerConfiguracionNegocio: vi.fn(), guardarConfiguracionNegocio: vi.fn() },
      dashboard: { obtenerDashboard: vi.fn() },
      inventory: {
        listarInventario: vi.fn(), listarMovimientosInventario: vi.fn(),
        registrarMovimientoInventario: vi.fn()
      },
      paymentMethods: {
        cambiarEstadoMetodoPago: vi.fn(), listarMetodosPago: vi.fn(),
        listarTodosMetodosPago: vi.fn(), crearMetodoPago: vi.fn(), actualizarMetodoPago: vi.fn()
      },
      products: {
        listarProductos: vi.fn(), buscarProductoPorCodigoBarras: vi.fn(),
        solicitarRegistroProducto: vi.fn(), listarSolicitudesProductoPendientes: vi.fn(),
        cambiarEstadoSolicitudProducto: vi.fn(), crearProducto: vi.fn(),
        actualizarProducto: vi.fn(), actualizarProductoParcial: vi.fn()
      },
      reports: { obtenerReporteVentas: vi.fn() },
      sellers: {
        listarVendedores: vi.fn(), obtenerVendedorActual: vi.fn(), crearVendedor: vi.fn(),
        enviarInvitacionVendedor: vi.fn(), cambiarEstadoVendedor: vi.fn()
      },
      sales: { listarVentas: vi.fn(), crearVenta: vi.fn(), anularVenta: vi.fn() }
    };

    TestBed.configureTestingModule({
      providers: [
        PosApiService,
        { provide: CategoriasService, useValue: apis['categories'] },
        { provide: ConfiguracionService, useValue: apis['configuration'] },
        { provide: DashboardService, useValue: apis['dashboard'] },
        { provide: InventarioService, useValue: apis['inventory'] },
        { provide: MetodosPagoService, useValue: apis['paymentMethods'] },
        { provide: ProductosService, useValue: apis['products'] },
        { provide: ReportesService, useValue: apis['reports'] },
        { provide: SolicitudesDeProductosService, useValue: apis['products'] },
        { provide: VendedoresService, useValue: apis['sellers'] },
        { provide: VentasService, useValue: apis['sales'] }
      ]
    });
    service = TestBed.inject(PosApiService);
  });

  it('forwards API calls and constructs the request bodies', () => {
    const category = { nombre: 'Abarrotes', descripcion: 'Productos secos' };
    const product = {
      nombre: 'Arroz', precioCompra: 2, precioVenta: 3, stockMinimo: 1,
      unidadVenta: 'UNIDAD' as const, categoriaId: 7
    };
    const movement = { productoId: 5, tipo: 'ENTRADA', cantidad: 2, motivo: 'Reposición' };
    const seller = { nombres: 'Ada', apellidos: 'Luz', correo: 'ada@example.test' };
    const payment = { nombre: 'Efectivo', requiereReferencia: false };
    const sale = { vendedorId: 2, descuento: 0, detalles: [], pagos: [] };
    const configuration = { nombre: 'VendeYA', moneda: 'PEN' };

    service.categories();
    service.createCategory(category);
    service.updateCategory(3, category);
    service.setCategoryActive(3, false);
    service.products();
    service.productByBarcode('12345');
    service.requestProductRegistration('12345');
    service.requestProductRegistrationByName('Producto nuevo');
    service.pendingProductRegistrationRequests();
    service.updateProductRegistrationRequest(4, 'ATENDIDA');
    service.createProduct(product);
    service.updateProduct(5, product);
    service.setProductActive(5, true);
    service.inventory();
    service.inventoryMovements();
    service.moveInventory(movement);
    service.sellers();
    service.currentSeller();
    service.createSeller(seller);
    service.sendSellerInvitation(6);
    service.setSellerActive(6, false);
    service.setPaymentMethodActive(8, true);
    service.paymentMethods();
    service.allPaymentMethods();
    service.createPaymentMethod(payment);
    service.updatePaymentMethod(8, payment);
    service.sales();
    service.createSale(sale);
    service.cancelSale(9, 'Error de registro');
    service.businessConfiguration();
    service.saveBusinessConfiguration(configuration);
    service.dashboard();
    service.salesReport({ desde: '2026-01-01', vendedorId: 2, estado: 'COMPLETADA' });

    expect(apis['categories']['actualizarCategoriaParcial']).toHaveBeenCalledWith(3, { activo: false });
    expect(apis['products']['solicitarRegistroProducto']).toHaveBeenNthCalledWith(1, { codigoBarras: '12345' });
    expect(apis['products']['solicitarRegistroProducto']).toHaveBeenNthCalledWith(2, { nombreSugerido: 'Producto nuevo' });
    expect(apis['products']['cambiarEstadoSolicitudProducto']).toHaveBeenCalledWith(4, { estado: 'ATENDIDA' });
    expect(apis['products']['actualizarProductoParcial']).toHaveBeenCalledWith(5, { activo: true });
    expect(apis['sellers']['cambiarEstadoVendedor']).toHaveBeenCalledWith(6, { activo: false });
    expect(apis['paymentMethods']['cambiarEstadoMetodoPago']).toHaveBeenCalledWith(8, { activo: true });
    expect(apis['sales']['anularVenta']).toHaveBeenCalledWith(9, { motivo: 'Error de registro' });
    expect(apis['reports']['obtenerReporteVentas'])
      .toHaveBeenCalledWith('2026-01-01', undefined, 2, undefined, undefined, 'COMPLETADA', undefined);
  });
});
