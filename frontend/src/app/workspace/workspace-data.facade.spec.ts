import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { PosApiService } from '../core/pos-api.service';
import type {
  BusinessConfiguration,
  Category,
  InventoryItem,
  PaymentMethod,
  Product,
  Seller
} from '../core/pos-api.service';
import { WorkspaceDataFacade } from './workspace-data.facade';

describe('WorkspaceDataFacade', () => {
  let facade: WorkspaceDataFacade;
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let auth: { hasRole: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    const category: Category = { id: 1, nombre: 'Abarrotes', activo: true };
    const product: Product = {
      id: 5, categoriaId: 1, codigo: 'ARR-1', nombre: 'Arroz', precioCompra: 2,
      precioVenta: 3, stockMinimo: 1, unidadVenta: 'UNIDAD', activo: true
    };
    const inventoryItem: InventoryItem = {
      productoId: 5, codigo: 'ARR-1', producto: 'Arroz', stockActual: 2, stockMinimo: 1, stockBajo: false
    };
    const seller: Seller = {
      id: 1, nombres: 'Ada', apellidos: 'Luz', correo: 'ada@example.test',
      activo: true, creadoEn: '2026-01-01T00:00:00Z'
    };
    const payment: PaymentMethod = {
      id: 1, nombre: 'Efectivo', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', activo: true
    };
    const configuration: BusinessConfiguration = { nombre: 'VendeYA', moneda: 'PEN' };
    const scanProduct: Product = { ...product, id: 8, codigo: 'SCAN-8' };

    api = {
      products: vi.fn(() => of([product])),
      inventory: vi.fn(() => of([inventoryItem])),
      sales: vi.fn(() => of([])),
      categories: vi.fn(() => of([category])),
      inventoryMovements: vi.fn(() => of([])),
      sellers: vi.fn(() => of([seller])),
      currentSeller: vi.fn(() => of(seller)),
      paymentMethods: vi.fn(() => of([payment])),
      businessConfiguration: vi.fn(() => of(configuration)),
      allPaymentMethods: vi.fn(() => of([payment])),
      updateCategory: vi.fn(), createCategory: vi.fn(() => of(category)),
      setCategoryActive: vi.fn(), createProduct: vi.fn(), updateProduct: vi.fn(),
      setProductActive: vi.fn(), requestProductRegistration: vi.fn(),
      requestProductRegistrationByName: vi.fn(), pendingProductRegistrationRequests: vi.fn(),
      updateProductRegistrationRequest: vi.fn(), moveInventory: vi.fn(() => of(null)),
      createSeller: vi.fn(), sendSellerInvitation: vi.fn(), setSellerActive: vi.fn(),
      updatePaymentMethod: vi.fn(), createPaymentMethod: vi.fn(),
      setPaymentMethodActive: vi.fn(), saveBusinessConfiguration: vi.fn(),
      productByBarcode: vi.fn(() => of(scanProduct)), createSale: vi.fn(), cancelSale: vi.fn()
    };
    auth = { hasRole: vi.fn(() => true) };
    TestBed.configureTestingModule({
      providers: [
        WorkspaceDataFacade,
        { provide: PosApiService, useValue: api },
        { provide: AuthService, useValue: auth }
      ]
    });
    facade = TestBed.inject(WorkspaceDataFacade);
  });

  it('combines dashboard data and applies role-aware page loading', async () => {
    expect(await firstValueFrom(facade.dashboard())).toEqual({
      products: expect.any(Array), inventory: expect.any(Array), sales: []
    });
    expect(await firstValueFrom(facade.catalog())).toMatchObject({ products: expect.any(Array), categories: expect.any(Array) });

    api['categories'].mockReturnValue(throwError(() => new Error('categorías no disponibles')));
    const inventory = await firstValueFrom(facade.inventory());
    expect(inventory.categories).toEqual([]);

    const activeSeller: Seller = {
      id: 1, nombres: 'Ada', apellidos: 'Luz', correo: 'ada@example.test', activo: true, creadoEn: ''
    };
    const inactiveSeller = { ...activeSeller, id: 2, activo: false };
    api['sellers'].mockReturnValue(of([activeSeller, inactiveSeller]));
    api['businessConfiguration'].mockReturnValue(throwError(() => new Error('sin configuración')));
    const adminPos = await firstValueFrom(facade.pointOfSale());
    expect(adminPos.sellers).toEqual([activeSeller]);
    expect(adminPos.configuration).toBeNull();
    expect(facade.categoryLoadFailed()).toBe(true);

    auth.hasRole.mockReturnValue(false);
    api['currentSeller'].mockReturnValue(of(inactiveSeller));
    api['categories'].mockReturnValue(of([]));
    const sellerPos = await firstValueFrom(facade.pointOfSale());
    expect(sellerPos.sellers).toEqual([]);
    expect(facade.categoryLoadFailed()).toBe(false);

    api['businessConfiguration'].mockReturnValue(throwError(() => new Error('sin configuración')));
    expect((await firstValueFrom(facade.sales())).configuration).toBeNull();
    expect(await firstValueFrom(facade.currencyPreference())).toBeNull();
  });

  it('distinguishes a missing configuration from other configuration errors', async () => {
    api['businessConfiguration'].mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    const adminConfiguration = await firstValueFrom(facade.configuration());
    expect(adminConfiguration.configuration).toBeNull();
    expect(adminConfiguration.sellers).toHaveLength(1);

    auth.hasRole.mockReturnValue(false);
    api['businessConfiguration'].mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    await expect(firstValueFrom(facade.configuration())).rejects.toMatchObject({ status: 503 });
    expect(api['sellers']).toHaveBeenCalledTimes(1);
  });

  it('forwards administration commands and performs optional barcode stock entry', async () => {
    const category = { nombre: 'Bebidas', descripcion: '' };
    const product = {
      nombre: 'Agua', precioCompra: 1, precioVenta: 2, stockMinimo: 1,
      unidadVenta: 'UNIDAD' as const, categoriaId: 1
    };
    const seller = { nombres: 'Ada', apellidos: 'Luz', correo: 'ada@example.test' };
    const payment = { nombre: 'Efectivo', requiereReferencia: false };
    const configuration = { nombre: 'VendeYA', moneda: 'PEN' };
    const sale = { vendedorId: 1, descuento: 0, detalles: [], pagos: [] };

    facade.sellersList();
    facade.paymentMethodsAdmin();
    facade.categoriesList();
    facade.saveCategory(null, category);
    facade.saveCategory(1, category);
    facade.setCategoryActive(1, false);
    facade.saveProduct(null, product);
    facade.saveProduct(2, product);
    facade.setProductActive(2, true);
    facade.requestProductRegistration('123');
    facade.requestProductRegistrationByName('Agua');
    facade.pendingProductRegistrationRequests();
    facade.updateProductRegistrationRequest(3, 'ATENDIDA');
    facade.moveInventory({ productoId: 2, tipo: 'ENTRADA', cantidad: 1, motivo: 'Ajuste' });
    facade.createSeller(seller);
    facade.sendSellerInvitation(4);
    facade.setSellerActive(4, false);
    facade.savePaymentMethod(null, payment);
    facade.savePaymentMethod(5, payment);
    facade.setPaymentMethodActive(5, true);
    facade.saveConfiguration(configuration);
    facade.createSale(sale);
    facade.cancelSale(6, 'Solicitud del cliente');

    expect(api['createCategory']).toHaveBeenCalledWith(category);
    expect(api['updateCategory']).toHaveBeenCalledWith(1, category);
    expect(api['createProduct']).toHaveBeenCalledWith(product);
    expect(api['updateProduct']).toHaveBeenCalledWith(2, product);
    expect(api['createPaymentMethod']).toHaveBeenCalledWith(payment);
    expect(api['updatePaymentMethod']).toHaveBeenCalledWith(5, payment);
    expect(api['cancelSale']).toHaveBeenCalledWith(6, 'Solicitud del cliente');

    api['moveInventory'].mockClear();
    const lookup = await firstValueFrom(facade.lookupBarcode('SCAN-8', false));
    expect(lookup.id).toBe(8);
    expect(api['moveInventory']).not.toHaveBeenCalled();
    await firstValueFrom(facade.lookupBarcode('SCAN-8', true));
    expect(api['moveInventory']).toHaveBeenCalledWith({
      productoId: 8, tipo: 'ENTRADA', cantidad: 1, motivo: 'Entrada por escáner'
    });
  });

  it('creates only missing base categories and reloads the catalog', async () => {
    const existing = [{ id: 1, nombre: 'Abarrotes', activo: true } as Category];
    expect(await firstValueFrom(facade.createMissingBaseCategories(existing, ['ABARROTES'], (name) => name.toLowerCase())))
      .toEqual(existing);
    expect(api['createCategory']).not.toHaveBeenCalled();

    api['categories'].mockReturnValue(of([
      { id: 1, nombre: 'Abarrotes', activo: true },
      { id: 2, nombre: 'Bebidas', activo: true }
    ] as Category[]));
    const result = await firstValueFrom(facade.createMissingBaseCategories(
      existing, ['Abarrotes', 'Bebidas'], (name) => name.toLowerCase()
    ));
    expect(api['createCategory']).toHaveBeenCalledWith({ nombre: 'Bebidas', descripcion: '' });
    expect(result).toHaveLength(2);
  });
});
