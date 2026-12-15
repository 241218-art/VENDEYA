import { HttpErrorResponse } from '@angular/common/http';
import { of, Subject, throwError } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { afterEach } from 'vitest';
import { AuthService } from '../core/auth.service';
import { PosApiService } from '../core/pos-api.service';
import type { Category, InventoryItem, PaymentMethod, Product, ProductRegistrationRequest, Sale, Seller } from '../core/pos-api.service';
import { WorkspacePage } from './workspace.page';

function makeSale(id: number, date: Date, estado: Sale['estado'], total: number): Sale {
  return {
    id,
    cliente: 'Cliente',
    clienteId: 1,
    descuento: 0,
    detalles: [],
    estado,
    fechaVenta: date.toISOString(),
    impuesto: 0,
    numeroComprobante: `V-${id}`,
    pagos: [],
    subtotal: total,
    total,
    ganancia: 0,
    vendedor: 'Vendedor',
    vendedorId: 1
  };
}

function makePrintWindow(write = vi.fn()): Window {
  return {
    document: {
      open: vi.fn(),
      write,
      close: vi.fn()
    },
    focus: vi.fn(),
    print: vi.fn(),
    close: vi.fn()
  } as unknown as Window;
}

describe('WorkspacePage payment QR', () => {
  const api = {
    productByBarcode: vi.fn(),
    requestProductRegistration: vi.fn(),
    requestProductRegistrationByName: vi.fn(),
    pendingProductRegistrationRequests: vi.fn(),
    updateProductRegistrationRequest: vi.fn(),
    products: vi.fn(),
    inventory: vi.fn(),
    inventoryMovements: vi.fn(),
    moveInventory: vi.fn(),
    currentSeller: vi.fn(),
    sellers: vi.fn(),
    paymentMethods: vi.fn(),
    allPaymentMethods: vi.fn(),
    sales: vi.fn(),
    createSale: vi.fn(),
    categories: vi.fn(),
    businessConfiguration: vi.fn(),
    createCategory: vi.fn(),
    updateCategory: vi.fn(),
    setCategoryActive: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
    setProductActive: vi.fn(),
    createSeller: vi.fn(),
    setSellerActive: vi.fn(),
    saveBusinessConfiguration: vi.fn(),
    updatePaymentMethod: vi.fn(),
    createPaymentMethod: vi.fn(),
    setPaymentMethodActive: vi.fn(),
    sendSellerInvitation: vi.fn()
  };
  const auth = {
    hasRole: vi.fn<(role: 'ADMIN' | 'VENDEDOR') => boolean>(() => true),
    logout: vi.fn(),
    subject: ''
  };
  let routeData: Subject<{ section: string }>;
  let queryParams: Subject<{ get: (name: string) => string | null }>;

  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    Object.values(api).forEach((method) => method.mockReset());
    auth.hasRole.mockReset();
    auth.hasRole.mockReturnValue(true);
    api.products.mockReturnValue(of([]));
    api.pendingProductRegistrationRequests.mockReturnValue(of([]));
    api.requestProductRegistration.mockReturnValue(of({
      codigoBarras: '',
      estado: 'PENDIENTE',
      yaExistia: false
    }));
    api.requestProductRegistrationByName.mockReturnValue(of({
      nombreSugerido: '',
      estado: 'PENDIENTE',
      yaExistia: false
    }));
    api.updateProductRegistrationRequest.mockReturnValue(of({}));
    api.inventory.mockReturnValue(of([]));
    api.inventoryMovements.mockReturnValue(of([]));
    api.moveInventory.mockReturnValue(of({}));
    api.categories.mockReturnValue(of([]));
    api.createCategory.mockReturnValue(of({}));
    api.updateCategory.mockReturnValue(of({}));
    api.setCategoryActive.mockReturnValue(of({}));
    api.createProduct.mockReturnValue(of({}));
    api.updateProduct.mockReturnValue(of({}));
    api.setProductActive.mockReturnValue(of({}));
    api.createSeller.mockReturnValue(of({}));
    api.setSellerActive.mockReturnValue(of({}));
    api.paymentMethods.mockReturnValue(of([]));
    api.allPaymentMethods.mockReturnValue(of([]));
    api.sellers.mockReturnValue(of([{ id: 1, nombres: 'Ada', apellidos: 'Luz', correo: 'ada@example.test', activo: true }]));
    api.businessConfiguration.mockReturnValue(of({
      nombre: 'Bodega',
      moneda: 'PEN',
      simboloMoneda: 'S/',
      mensajePieTicket: '',
      tamanoPapel: '58'
    }));
    routeData = new Subject<{ section: string }>();
    queryParams = new Subject<{ get: (name: string) => string | null }>();
    TestBed.configureTestingModule({
      imports: [WorkspacePage],
      providers: [
        { provide: PosApiService, useValue: api },
        { provide: AuthService, useValue: auth },
        { provide: ActivatedRoute, useValue: { data: routeData, queryParamMap: queryParams } },
        {
          provide: Router,
          useValue: {
            navigate: vi.fn(() => Promise.resolve(true)),
            createUrlTree: vi.fn((commands: unknown) => commands),
            serializeUrl: vi.fn((commands: unknown) => Array.isArray(commands) ? commands.join('') : '')
          }
        }
      ]
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('limits the mobile POS menu to its primary destinations and keeps settings separate', () => {
    vi.stubGlobal('MediaStream', class {});
    const fixture = TestBed.createComponent(WorkspacePage);
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.section.set('pos');
    fixture.detectChanges();

    const menuLabels = Array.from(root.querySelectorAll('.pos-menu-link strong'))
      .map((element) => element.textContent?.trim());
    expect(menuLabels).toEqual(['Inventario', 'Historial de ventas', 'Ajustes']);
    expect(root.querySelector('.pos-header-action[href="/configuracion"]')?.getAttribute('href'))
      .toBe('/configuracion');
    expect(root.querySelector('.pos-catalog-sheet')).not.toBeNull();
  });

  it('keeps the checkout action outside the scrollable payment content', () => {
    vi.stubGlobal('MediaStream', class {});
    const fixture = TestBed.createComponent(WorkspacePage);
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.section.set('pos');
    fixture.detectChanges();

    const sheet = root.querySelector<HTMLDetailsElement>('.pos-review-sheet');
    expect(sheet).not.toBeNull();
    sheet!.open = true;
    fixture.detectChanges();

    const scrollContent = root.querySelector('.checkout-scroll-content');
    const footer = root.querySelector('.checkout-footer');
    const confirmButton = root.querySelector('.checkout-button');
    expect(scrollContent).not.toBeNull();
    expect(footer).not.toBeNull();
    expect(footer?.parentElement).toBe(root.querySelector('.pos-review-panel'));
    expect(confirmButton?.parentElement).toBe(footer);
    expect(scrollContent?.contains(confirmButton)).toBe(false);
    fixture.destroy();
  });

  it('shows ADMIN shortcuts to management screens without linking to the POS', () => {
    vi.stubGlobal('MediaStream', class {});
    const fixture = TestBed.createComponent(WorkspacePage);
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.section.set('dashboard');
    fixture.detectChanges();

    const paths = Array.from(root.querySelectorAll<HTMLAnchorElement>('.dashboard-shortcut'))
      .map((link) => link.getAttribute('href'));
    expect(paths).toEqual([
      '/categorias',
      '/inventario',
      '/productos',
      '/ventas',
      '/reportes',
      '/metodos-pago',
      '/vendedores',
      '/configuracion'
    ]);
    expect(root.querySelector('.dashboard-back')).toBeNull();
    expect(root.querySelector('.dashboard-new-sale')).toBeNull();
    fixture.destroy();
  });

  it('shows only camera actions supported by the active scanner state', () => {
    vi.stubGlobal('MediaStream', class {});
    const pauseVideo = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    const fixture = TestBed.createComponent(WorkspacePage);
    const root = fixture.nativeElement as HTMLElement;
    const page = fixture.componentInstance;
    page.section.set('pos');
    page.scannerOpen.set(true);
    page.scannerRunning.set(true);
    page.scannerTorchSupported.set(true);
    page.scannerCameras.set([
      { deviceId: 'rear', label: 'Back camera' } as MediaDeviceInfo,
      { deviceId: 'front', label: 'Front camera' } as MediaDeviceInfo
    ]);
    fixture.detectChanges();

    expect(root.querySelector('[aria-label="Pausar cámara"]')).not.toBeNull();
    expect(root.querySelector('[aria-label="Encender linterna"]')).not.toBeNull();
    expect(root.querySelector('.pos-camera-picker')).not.toBeNull();
    expect(root.querySelector('[aria-label="Cerrar cámara"]')).not.toBeNull();

    page.scannerTorchSupported.set(false);
    page.scannerCameras.set([{ deviceId: 'rear', label: 'Back camera' } as MediaDeviceInfo]);
    fixture.detectChanges();

    expect(root.querySelector('.pos-torch-button')).toBeNull();
    expect(root.querySelector('.pos-camera-picker')).toBeNull();
    fixture.destroy();
    pauseVideo.mockRestore();
  });

  it('toggles the device torch through the active camera track and shows its ON state', async () => {
    const track = {
      applyConstraints: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn()
    } as unknown as MediaStreamTrack;
    class TestMediaStream {
      getVideoTracks() { return [track]; }
      getTracks() { return [track]; }
    }
    vi.stubGlobal('MediaStream', TestMediaStream);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;
    page.section.set('pos');
    page.scannerOpen.set(true);
    page.scannerRunning.set(true);
    page.scannerTorchSupported.set(true);
    fixture.detectChanges();
    const video = fixture.nativeElement.querySelector('video') as HTMLVideoElement;
    Object.defineProperty(video, 'srcObject', { configurable: true, writable: true, value: new TestMediaStream() });

    await page.toggleScannerTorch();
    fixture.detectChanges();

    expect(track.applyConstraints).toHaveBeenCalledWith({ advanced: [{ torch: true }] });
    expect(page.scannerTorchEnabled()).toBe(true);
    expect(fixture.nativeElement.querySelector('.pos-torch-state')?.textContent?.trim()).toBe('ON');
    fixture.destroy();
  });

  it('shows the selected seller in the POS header and logs out after stopping the scanner', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.sellers.set([{ id: 7, nombres: 'Hugo', apellidos: 'Zúñiga', activo: true } as Seller]);
    page.selectedSellerId = 7;

    expect(page.pointOfSaleSellerName).toBe('Hugo Zúñiga');
    page.logoutFromPointOfSale();
    expect(auth.logout).toHaveBeenCalledOnce();
  });

  it('shows six single-row settings accordions and keeps the business form collapsed', () => {
    vi.stubGlobal('MediaStream', class {});
    const fixture = TestBed.createComponent(WorkspacePage);
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.section.set('configuracion');
    fixture.detectChanges();

    expect(Array.from(root.querySelectorAll('.settings-shortcut')).map((element) => element.textContent?.trim()))
      .toHaveLength(6);
    expect(root.querySelector('#business-data')).toBeNull();
    expect(root.querySelector('.bluetooth-printer-panel')).toBeNull();
    expect(root.querySelector('.settings-shortcuts')?.getAttribute('aria-label')).toBe('Secciones de configuración');
    fixture.destroy();
  });

  it('expands and collapses the existing business configuration form', () => {
    vi.stubGlobal('MediaStream', class {});
    const fixture = TestBed.createComponent(WorkspacePage);
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.section.set('configuracion');
    fixture.detectChanges();

    const businessToggle = root.querySelector<HTMLButtonElement>('.settings-shortcut[aria-controls="business-data"]');
    expect(businessToggle?.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('#business-data')).toBeNull();

    businessToggle?.click();
    fixture.detectChanges();
    expect(businessToggle?.getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('#business-data form.settings-form')).not.toBeNull();

    businessToggle?.click();
    fixture.detectChanges();
    expect(businessToggle?.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('#business-data')).toBeNull();
    fixture.destroy();
  });

  it('creates only missing base categories and remains idempotent on a later settings load', () => {
    const listed = (id: number, nombre: string) => ({ id, nombre, descripcion: '', activo: true }) as Category;
    let categories = [listed(1, ' A l i m e n t o s '), listed(2, 'BEBIDAS')];
    api.categories.mockImplementation(() => of([...categories]));
    api.createCategory.mockImplementation((input: { nombre: string; descripcion?: string }) => {
      categories = [...categories, listed(categories.length + 1, input.nombre)];
      return of(categories[categories.length - 1]);
    });
    api.allPaymentMethods.mockReturnValue(of([]));
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;
    page.ngOnInit();

    routeData.next({ section: 'configuracion' });
    expect(api.createCategory).toHaveBeenCalledTimes(6);
    expect(categories).toHaveLength(8);

    routeData.next({ section: 'configuracion' });
    expect(api.createCategory).toHaveBeenCalledTimes(6);
    fixture.destroy();
  });

  it('loads only the authenticated seller for a VENDEDOR POS session', () => {
    auth.hasRole.mockReturnValue(false);
    const currentSeller = { id: 8, nombres: 'Vera', apellidos: 'Sol', activo: true };
    api.currentSeller.mockReturnValue(of(currentSeller));
    api.products.mockReturnValue(of([]));
    api.inventory.mockReturnValue(of([]));
    api.paymentMethods.mockReturnValue(of([]));
    api.categories.mockReturnValue(of([]));
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;
    page.ngOnInit();

    routeData.next({ section: 'pos' });

    expect(page.sellers()).toEqual([currentSeller]);
    expect(api.currentSeller).toHaveBeenCalledOnce();
    expect(api.sellers).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('shows the original message for unexpected POS loading errors', () => {
    api.sellers.mockReturnValue(throwError(() => new Error('No se pudo renovar la sesión.')));
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;
    page.ngOnInit();

    routeData.next({ section: 'pos' });

    expect(page.error()).toContain('No se pudo renovar la sesión.');
    fixture.destroy();
  });

  it('does not request or expose the admin seller picker when a VENDEDOR opens configuration', () => {
    auth.hasRole.mockReturnValue(false);
    api.categories.mockReturnValue(of([
      'Alimentos', 'Bebidas', 'Cuidado Personal', 'Limpieza',
      'Lácteos', 'Otros', 'Panadería', 'Snacks'
    ].map((nombre, index) => ({ id: index + 1, nombre, activo: true }) as Category)));
    api.allPaymentMethods.mockReturnValue(of([]));
    const fixture = TestBed.createComponent(WorkspacePage);
    fixture.detectChanges();
    routeData.next({ section: 'configuracion' });
    fixture.detectChanges();

    expect(api.sellers).not.toHaveBeenCalled();
    expect(api.currentSeller).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).querySelector('[aria-controls="settings-sellers"]')).toBeNull();
    fixture.destroy();
  });

  it('updates the existing Yape method instead of creating a duplicate', () => {
    const existing = { id: 6, nombre: 'yApE', requiereReferencia: false, modoReferencia: 'OPCIONAL', activo: true } as PaymentMethod;
    api.updatePaymentMethod.mockReturnValue(of(existing));
    api.allPaymentMethods.mockReturnValue(of([existing]));
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.allPaymentMethods.set([existing]);
    page.yapeForm = { imagenQr: 'data:image/png;base64,qr' };

    page.saveYapeMethod();

    expect(api.updatePaymentMethod).toHaveBeenCalledWith(6, {
      nombre: 'yApE',
      requiereReferencia: false,
      modoReferencia: 'OPCIONAL',
      activo: true,
      imagenQr: 'data:image/png;base64,qr'
    });
    expect(api.createPaymentMethod).not.toHaveBeenCalled();
  });

  it('saves the configured currency symbol, ticket footer, and paper preference with the business fields', () => {
    api.saveBusinessConfiguration.mockReturnValue(of({
      nombre: 'Bodega del Centro',
      moneda: 'PEN',
      simboloMoneda: 'S/.',
      mensajePieTicket: 'Gracias por visitarnos',
      tamanoPapel: '80'
    }));
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.settingsForm = {
      ...page.settingsForm,
      nombre: 'Bodega del Centro',
      moneda: 'pen',
      simboloMoneda: 'S/.',
      mensajePieTicket: ' Gracias por visitarnos ',
      tamanoPapel: '80'
    };

    page.saveConfiguration();

    expect(api.saveBusinessConfiguration).toHaveBeenCalledWith(expect.objectContaining({
      nombre: 'Bodega del Centro',
      moneda: 'PEN',
      simboloMoneda: 'S/.',
      mensajePieTicket: 'Gracias por visitarnos',
      tamanoPapel: '80'
    }));
  });

  it('soft-deletes categories through the active flag after explicit confirmation', () => {
    const category = { id: 12, nombre: 'Snacks', activo: true } as Category;
    api.setCategoryActive.mockReturnValue(of(category));
    api.categories.mockReturnValue(of([category]));
    api.categories.mockReturnValue(of([category]));
    const confirm = vi.fn(() => true);
    vi.stubGlobal('confirm', confirm);
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.section.set('configuracion');

    page.toggleCategory(category);

    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('se conservarán el historial'));
    expect(api.setCategoryActive).toHaveBeenCalledWith(12, false);
  });

  it('covers category and product create, edit, cancel, and activation flows', () => {
    const category = { id: 12, nombre: 'Snacks', descripcion: 'Empacados', activo: true } as Category;
    const product = {
      id: 15, codigo: 'SN-15', codigoBarras: '12345', nombre: 'Galletas',
      descripcion: 'Paquete', precioCompra: 2, precioVenta: 3, stockMinimo: 2,
      unidadVenta: 'UNIDAD', categoriaId: category.id, activo: true
    } as Product;
    api.updateCategory.mockReturnValue(of(category));
    api.createProduct.mockReturnValue(of(product));
    api.updateProduct.mockReturnValue(of(product));
    api.setProductActive.mockReturnValue(of({ ...product, activo: false }));
    api.categories.mockReturnValue(of([category]));
    api.products.mockReturnValue(of([product]));
    const confirm = vi.fn(() => true);
    vi.stubGlobal('confirm', confirm);
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.section.set('categorias');

    page.editCategory(category);
    expect(page.categoryForm).toEqual({ nombre: 'Snacks', descripcion: 'Empacados' });
    page.createCategory();
    expect(api.updateCategory).toHaveBeenCalledWith(12, { nombre: 'Snacks', descripcion: 'Empacados' });
    page.editCategory(category);
    page.cancelCategoryEdit();
    expect(page.editingCategoryId).toBeNull();

    page.categories.set([category]);
    page.toggleCategory({ ...category, activo: false });
    expect(api.setCategoryActive).toHaveBeenCalledWith(12, true);

    page.editProduct(product);
    expect(page.productForm.codigoBarras).toBe('12345');
    page.productForm.imagen = 'data:image/gif;base64,invalid';
    page.createProduct();
    expect(api.createProduct).not.toHaveBeenCalled();
    expect(page.productImageError()).toContain('imagen PNG');
    page.cancelProductEdit();
    expect(page.editingProductId).toBeNull();
    page.productForm.nombre = 'Galletas';
    page.createProduct();
    expect(api.createProduct).toHaveBeenCalled();
    page.toggleProduct(product);
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('Galletas'));
    expect(api.setProductActive).toHaveBeenCalledWith(15, false);
  });

  it('handles seller creation conflicts, successful creation, invitations, and status changes', () => {
    const seller = {
      id: 4, nombres: 'Ada', apellidos: 'Luz', correo: 'ada@example.test', activo: true
    } as Seller;
    api.createSeller.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    api.sendSellerInvitation.mockReturnValue(of({}));
    api.setSellerActive.mockReturnValue(of({ ...seller, activo: false }));
    api.sellers.mockReturnValue(of([seller]));
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.sellerForm = { nombres: 'Ada', apellidos: 'Luz', correo: 'ada@example.test' };

    page.createSeller();
    expect(page.error()).toContain('Ese correo ya tiene una cuenta');
    expect(page.savingSeller()).toBe(false);

    api.createSeller.mockReturnValue(of(seller));
    page.createSeller();
    expect(page.sellerForm).toEqual({ nombres: '', apellidos: '', correo: '' });
    expect(page.notice()).toContain('Se envió una invitación');

    page.sendSellerInvitation(seller);
    expect(api.sendSellerInvitation).toHaveBeenCalledWith(4);
    expect(page.notice()).toContain('Ada Luz');
    page.toggleSeller(seller);
    expect(api.setSellerActive).toHaveBeenCalledWith(4, false);
    expect(page.notice()).toContain('desactivado');
  });

  it('returns admin management pages to the ADMIN hub regardless of their entry point', () => {
    vi.stubGlobal('MediaStream', class {});
    const fixture = TestBed.createComponent(WorkspacePage);
    const root = fixture.nativeElement as HTMLElement;
    const page = fixture.componentInstance;
    page.section.set('configuracion');
    fixture.detectChanges();

    for (const id of ['settings-payment-methods', 'settings-sellers', 'settings-categories']) {
      root.querySelector<HTMLButtonElement>(`.settings-shortcut[aria-controls="${id}"]`)?.click();
      fixture.detectChanges();
    }

    for (const selector of [
      '.settings-admin-link[routerLink="/metodos-pago"]',
      '.settings-admin-link[routerLink="/vendedores"]',
      '.settings-admin-link[routerLink="/categorias"]'
    ]) {
      const link = fixture.debugElement.query(By.css(selector)).injector.get(RouterLink);
      expect(link.queryParams).toBeUndefined();
    }

    queryParams.next({ get: (name) => name === 'from' ? 'settings' : null });
    for (const [section, selector] of [
      ['metodos-pago', '.payment-methods-back'],
      ['vendedores', '.vendors-back'],
      ['categorias', '.categories-back']
    ]) {
      page.section.set(section);
      fixture.detectChanges();
      expect(root.querySelector(selector)?.getAttribute('href')).toBe('/dashboard');
    }

    queryParams.next({ get: () => null });
    page.section.set('categorias');
    fixture.detectChanges();
    expect(root.querySelector('.categories-back')?.getAttribute('href')).toBe('/dashboard');
    page.section.set('metodos-pago');
    fixture.detectChanges();
    expect(root.querySelector('.payment-methods-back')?.getAttribute('href')).toBe('/dashboard');
    page.section.set('vendedores');
    fixture.detectChanges();
    expect(root.querySelector('.vendors-back')?.getAttribute('href')).toBe('/dashboard');
    page.section.set('inventario');
    fixture.detectChanges();
    expect(root.querySelector('.inventory-back')?.getAttribute('href')).toBe('/dashboard');
    page.section.set('ventas');
    fixture.detectChanges();
    expect(root.querySelector('.sales-back')?.getAttribute('href')).toBe('/dashboard');
    expect(root.querySelector('.sales-new-sale')).toBeNull();
    page.section.set('configuracion');
    fixture.detectChanges();
    expect(root.querySelector('.configuration-back')?.getAttribute('href')).toBe('/dashboard');
    page.section.set('productos');
    fixture.detectChanges();
    expect(root.querySelector('.new-product-topbar .inventory-back')?.getAttribute('href')).toBe('/dashboard');
    fixture.destroy();
  });

  it('keeps seller sales navigation and the new-sale action on the POS', () => {
    vi.stubGlobal('MediaStream', class {});
    auth.hasRole.mockImplementation((role) => role === 'VENDEDOR');
    const fixture = TestBed.createComponent(WorkspacePage);
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.section.set('ventas');
    fixture.detectChanges();

    expect(root.querySelector('.sales-back')?.getAttribute('href')).toBe('/pos');
    expect(root.querySelector('.sales-new-sale')?.getAttribute('href')).toBe('/pos');
    fixture.destroy();
  });

  it('sends an invitation only for an active seller without a Keycloak identity', () => {
    vi.stubGlobal('MediaStream', class {});
    api.sendSellerInvitation.mockReturnValue(of({}));
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;
    page.section.set('vendedores');
    page.sellers.set([
      {
        id: 21,
        nombres: 'Pending',
        apellidos: 'Seller',
        correo: 'pending@example.test',
        activo: true,
        creadoEn: '2026-01-01T00:00:00Z'
      },
      {
        id: 22,
        identidadKeycloak: 'linked-keycloak-id',
        nombres: 'Linked',
        apellidos: 'Seller',
        correo: 'linked@example.test',
        activo: true,
        creadoEn: '2026-01-01T00:00:00Z'
      },
      {
        id: 23,
        nombres: 'Inactive',
        apellidos: 'Seller',
        correo: 'inactive@example.test',
        activo: false,
        creadoEn: '2026-01-01T00:00:00Z'
      }
    ]);
    fixture.detectChanges();

    const invitationButtons = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.vendors-list-panel button')
    ).filter((button) => button.textContent?.includes('Enviar invitación'));

    expect(invitationButtons).toHaveLength(1);
    invitationButtons[0].click();
    expect(api.sendSellerInvitation).toHaveBeenCalledWith(21);
  });

  it('removes camera-pointing guidance while retaining scanner status and error feedback', async () => {
    vi.stubGlobal('MediaStream', class {});
    const pauseVideo = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    const playVideo = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const fixture = TestBed.createComponent(WorkspacePage);
    const root = fixture.nativeElement as HTMLElement;
    const page = fixture.componentInstance;
    page.section.set('pos');
    page.scannerOpen.set(true);
    page.scannerRunning.set(true);
    page.scannerPaused.set(true);
    page.scannerMessage.set('Escaneo pausado.');
    page.scannerError.set('No se pudo leer el código.');
    fixture.detectChanges();

    expect(root.querySelector('.pos-camera-hint')).toBeNull();
    expect(root.textContent).not.toContain('Apunta al código de barras');
    expect(root.textContent).not.toContain('Apunta la cámara al código de barras del producto');
    expect(root.querySelector('.pos-scanner-message')?.textContent).toContain('Escaneo pausado.');
    expect(root.querySelector('.pos-scanner-error')?.textContent).toContain('No se pudo leer el código.');

    page.scannerMessage.set('Buscando el código 123456…');
    fixture.detectChanges();
    expect(root.querySelector('.pos-scanner-message')?.textContent).toContain('Buscando el código 123456');
    page.scannerMessage.set('No se encontró un producto activo con este código.');
    page.unmatchedBarcode.set('999999');
    fixture.detectChanges();
    expect(root.querySelector('.pos-scanner-message')?.textContent).toContain('No se encontró');
    expect(root.querySelector('.pos-scanner-unmatched')?.textContent).toContain('999999');

    await page.toggleScannerPause();
    fixture.detectChanges();
    expect(page.scannerPaused()).toBe(false);
    expect(page.scannerMessage()).toBe('');
    expect(root.textContent).not.toContain('Apunta la cámara al código de barras del producto');
    fixture.destroy();
    pauseVideo.mockRestore();
    playVideo.mockRestore();
  });

  it('keeps Bluetooth printer guidance honest and reveals it only from its list row', () => {
    vi.stubGlobal('MediaStream', class {});
    const fixture = TestBed.createComponent(WorkspacePage);
    const root = fixture.nativeElement as HTMLElement;
    const page = fixture.componentInstance;
    page.section.set('configuracion');
    fixture.detectChanges();

    root.querySelector<HTMLButtonElement>('.settings-shortcut[aria-controls="bluetooth-printer-help"]')?.click();
    fixture.detectChanges();
    expect(root.querySelector('#bluetooth-printer-title')?.textContent?.trim())
      .toBe('Impresora Bluetooth');
    expect(root.textContent).toContain('no puede descubrir ni emparejar dispositivos Bluetooth');
    expect(root.querySelector('.bluetooth-printer-panel button.button')?.textContent?.trim()).toBe('Abrir diálogo de impresión');
    expect(root.textContent).toContain('no inicia un escaneo Bluetooth');
    fixture.destroy();
  });

  it('exposes only the QR image belonging to the selected payment method', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.paymentMethods.set([
      { id: 1, nombre: 'Efectivo', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', activo: true },
      { id: 2, nombre: 'Yape', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', imagenQr: 'data:image/png;base64,qr', activo: true }
    ]);

    page.selectedPaymentMethodId = 1;
    expect(page.selectedPaymentMethodQrImage).toBeNull();

    page.selectedPaymentMethodId = 2;
    expect(page.selectedPaymentMethodQrImage).toBe('data:image/png;base64,qr');
  });

  it('updates the selected payment method and its reference and QR state', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.paymentMethods.set([
      { id: 1, nombre: 'Efectivo', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', activo: true },
      { id: 2, nombre: 'Transferencia', requiereReferencia: true, modoReferencia: 'OBLIGATORIA', imagenQr: 'data:image/png;base64,qr', activo: true }
    ]);

    page.selectPaymentMethod(2);

    expect(page.selectedPaymentMethodId).toBe(2);
    expect(page.requiresPaymentReference()).toBe(true);
    expect(page.selectedPaymentMethodQrImage).toBe('data:image/png;base64,qr');
  });

  it('allows an optional payment reference without requiring it at checkout', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.cart.set([{ product: { id: 31, nombre: 'Agua', precioVenta: 5 } as Product, quantity: 1 }]);
    page.sellers.set([{ id: 1, nombres: 'Ada', apellidos: 'Luz', activo: true } as Seller]);
    page.paymentMethods.set([{
      id: 18, nombre: 'Transferencia', requiereReferencia: false,
      modoReferencia: 'OPCIONAL', activo: true
    }]);
    page.selectedSellerId = 1;
    page.selectedPaymentMethodId = 18;

    expect(page.showsPaymentReference()).toBe(true);
    expect(page.requiresPaymentReference()).toBe(false);
    expect(page.canCompleteSale).toBe(true);
  });

  it('edits a payment method in the modal and waits for confirmation before saving', () => {
    const existing = {
      id: 22, nombre: 'Transferencia', requiereReferencia: false,
      modoReferencia: 'OPCIONAL', imagenQr: 'data:image/png;base64,qr', activo: true
    } as PaymentMethod;
    const updated = { ...existing, nombre: 'Transferencia bancaria', activo: false };
    api.updatePaymentMethod.mockReturnValue(of(updated));
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.allPaymentMethods.set([existing]);

    page.editPaymentMethod(existing);
    expect(page.paymentEditorOpen()).toBe(true);
    expect(page.paymentMethodForm.modoReferencia).toBe('OPCIONAL');
    expect(page.paymentMethodForm.imagenQr).toBe(existing.imagenQr);
    expect(page.paymentMethodForm.activo).toBe(true);
    page.paymentMethodForm.nombre = 'Transferencia bancaria';
    page.paymentMethodForm.activo = false;
    page.savePaymentMethod();

    expect(page.paymentConfirmation()).toBe('save');
    expect(api.updatePaymentMethod).not.toHaveBeenCalled();
    page.confirmPaymentAction();

    expect(api.updatePaymentMethod).toHaveBeenCalledWith(22, expect.objectContaining({
      nombre: 'Transferencia bancaria',
      modoReferencia: 'OPCIONAL',
      requiereReferencia: false,
      imagenQr: existing.imagenQr,
      activo: false
    }));
    expect(page.paymentEditorOpen()).toBe(false);
    expect(page.allPaymentMethods()).toEqual([updated]);
    expect(page.paymentMethods()).toEqual([]);
    expect(page.notice()).toContain('Cambios guardados');
  });

  it('creates payment methods after confirmation and refreshes the saved Yape QR', () => {
    const yape = {
      id: 42, nombre: 'Yape', requiereReferencia: false,
      modoReferencia: 'OPCIONAL', imagenQr: '', activo: true
    } as PaymentMethod;
    const savedYape = { ...yape, imagenQr: 'data:image/png;base64,qr' };
    api.createPaymentMethod.mockReturnValue(of(yape));
    api.updatePaymentMethod.mockReturnValue(of(savedYape));
    api.allPaymentMethods.mockReturnValue(of([savedYape]));
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());

    page.openNewPaymentMethod();
    page.savePaymentMethod();
    expect(page.paymentConfirmation()).toBeNull();
    page.paymentMethodForm.nombre = 'Yape';
    page.paymentMethodForm.modoReferencia = 'OPCIONAL';
    page.savePaymentMethod();
    expect(page.paymentConfirmation()).toBe('save');
    page.cancelPaymentConfirmation();
    expect(api.createPaymentMethod).not.toHaveBeenCalled();

    page.savePaymentMethod();
    page.confirmPaymentAction();
    expect(api.createPaymentMethod).toHaveBeenCalledWith(expect.objectContaining({
      nombre: 'Yape',
      modoReferencia: 'OPCIONAL',
      requiereReferencia: false
    }));
    expect(page.allPaymentMethods()).toEqual([yape]);
    page.yapeForm = { imagenQr: savedYape.imagenQr };
    page.saveYapeMethod();
    expect(api.updatePaymentMethod).toHaveBeenCalledWith(42, expect.objectContaining({
      imagenQr: savedYape.imagenQr
    }));
    expect(page.yapeForm.imagenQr).toBe(savedYape.imagenQr);
    page.removeQrImage('settings');
    expect(page.yapeForm.imagenQr).toBe('');
    page.cancelPaymentEdit();
    expect(page.paymentEditorOpen()).toBe(false);
  });

  it('confirms activation changes before calling the API and updates both method lists', () => {
    const inactive = { id: 29, nombre: 'Transferencia', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', activo: false } as PaymentMethod;
    const active = { ...inactive, activo: true };
    api.setPaymentMethodActive.mockReturnValue(of(active));
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.allPaymentMethods.set([inactive]);

    page.togglePaymentMethod(inactive);
    expect(page.paymentConfirmation()).toBe('status');
    expect(api.setPaymentMethodActive).not.toHaveBeenCalled();
    page.confirmPaymentAction();

    expect(api.setPaymentMethodActive).toHaveBeenCalledWith(29, true);
    expect(page.allPaymentMethods()).toEqual([active]);
    expect(page.paymentMethods()).toEqual([active]);
    expect(page.notice()).toContain('activado');
  });

  it('resolves the four primary payments by active name and keeps extra methods selectable', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const methods = [
      { id: 11, nombre: 'efectivo', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', activo: true },
      { id: 12, nombre: 'Yape', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', imagenQr: 'yape-qr', activo: true },
      { id: 13, nombre: 'Plin', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', imagenQr: 'plin-qr', activo: true },
      { id: 14, nombre: 'Tarjeta', requiereReferencia: true, modoReferencia: 'OBLIGATORIA', activo: true },
      { id: 15, nombre: 'Transferencia', requiereReferencia: true, modoReferencia: 'OBLIGATORIA', activo: true }
    ] as PaymentMethod[];
    page.paymentMethods.set(methods);

    expect(page.primaryPaymentOptions.map((option) => page.primaryPaymentMethod(option.name)?.id))
      .toEqual([11, 12, 13, 14]);
    expect(page.additionalPaymentMethods).toEqual([methods[4]]);

    page.selectPrimaryPayment('Plin');
    expect(page.selectedPaymentMethodId).toBe(13);
    expect(page.selectedPaymentMethodQrImage).toBe('plin-qr');
  });

  it('renders the four primary checkout choices beside enabled custom methods', () => {
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;
    page.section.set('pos');
    page.cart.set([{ product: { id: 2, nombre: 'Agua', precioVenta: 3 } as Product, quantity: 1 }]);
    page.sellers.set([{ id: 1, nombres: 'Ada', apellidos: 'Luz', activo: true } as Seller]);
    page.selectedSellerId = 1;
    page.paymentMethods.set([
      { id: 1, nombre: 'Efectivo', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', activo: true },
      { id: 2, nombre: 'Yape', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', activo: true },
      { id: 3, nombre: 'Plin', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', activo: true },
      { id: 4, nombre: 'Tarjeta', requiereReferencia: true, modoReferencia: 'OBLIGATORIA', activo: true },
      { id: 5, nombre: 'Transferencia', requiereReferencia: true, modoReferencia: 'OBLIGATORIA', activo: true }
    ]);
    page.selectedPaymentMethodId = 1;
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.pos-review-button')?.click();
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.secondary-payment-select .option-picker-trigger')?.click();
    fixture.detectChanges();
    expect(Array.from(root.querySelectorAll('.primary-payment-tile strong'))
      .map((label) => label.textContent?.trim()))
      .toEqual(['Efectivo', 'Yape', 'Plin', 'Tarjeta']);
    expect(Array.from(root.querySelectorAll('.option-picker-option'))
      .map((option) => option.textContent?.trim()))
      .toContain('Transferencia');
    fixture.destroy();
  });

  it('validates cash received, calculates change, and sends only the sale total', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const product = { id: 4, nombre: 'Leche', precioVenta: 12.5 } as Product;
    page.cart.set([{ product, quantity: 2 }]);
    page.sellers.set([{ id: 1, nombres: 'Ada', apellidos: 'Luz', activo: true } as Seller]);
    page.paymentMethods.set([{ id: 8, nombre: 'Efectivo', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', activo: true }]);
    page.selectedSellerId = 1;
    page.selectedPaymentMethodId = 8;
    page.cashReceived = 20;
    api.createSale.mockReturnValue(of(makeSale(40, new Date(), 'COMPLETADA', 25)));
    vi.spyOn(window, 'open').mockReturnValue(makePrintWindow());

    expect(page.cashPaymentValid).toBe(false);
    expect(page.canCompleteSale).toBe(false);
    page.completeSale();
    expect(api.createSale).not.toHaveBeenCalled();
    expect(page.error()).toContain('igual o mayor');

    page.cashReceived = 50;
    expect(page.cashPaymentValid).toBe(true);
    expect(page.cashChange).toBe(20.5);
    page.completeSale();

    expect(api.createSale).toHaveBeenCalledWith(expect.objectContaining({
      vendedorId: 1,
      pagos: [{ metodoPagoId: 8, monto: 29.5 }]
    }));
    expect(page.cart()).toEqual([]);
    expect(page.cashReceived).toBeNull();
    expect(page.notice()).toContain('registrada correctamente');
  });

  it('stores card type, last four digits, and operation in the existing payment reference', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const product = { id: 4, nombre: 'Leche', precioVenta: 12 } as Product;
    page.cart.set([{ product, quantity: 1 }]);
    page.sellers.set([{ id: 1, nombres: 'Ada', apellidos: 'Luz', activo: true } as Seller]);
    page.paymentMethods.set([{ id: 9, nombre: 'Tarjeta', requiereReferencia: true, modoReferencia: 'OBLIGATORIA', activo: true }]);
    page.selectedSellerId = 1;
    page.selectedPaymentMethodId = 9;
    page.cardType = 'Crédito';
    page.cardLastFour = '4821';
    page.cardOperationNumber = 'OP-7782';
    api.createSale.mockReturnValue(of(makeSale(41, new Date(), 'COMPLETADA', 12)));
    vi.spyOn(window, 'open').mockReturnValue(makePrintWindow());

    expect(page.canCompleteSale).toBe(true);
    page.completeSale();

    expect(api.createSale).toHaveBeenCalledWith(expect.objectContaining({
      pagos: [{
        metodoPagoId: 9,
        monto: 14.16,
        referencia: 'Crédito · **** 4821 · Operación OP-7782'
      }]
    }));
  });

  it('opens the receipt from checkout only after saving, resets the cart, and reloads POS stock', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const product = { id: 4, nombre: 'Leche', precioVenta: 12 } as Product;
    const events: string[] = [];
    const printWindow = makePrintWindow(vi.fn(() => events.push('print')));
    const open = vi.spyOn(window, 'open').mockImplementation(() => {
      events.push('open');
      return printWindow;
    });
    page.cart.set([{ product, quantity: 1 }]);
    page.sellers.set([{ id: 1, nombres: 'Ada', apellidos: 'Luz', activo: true } as Seller]);
    page.paymentMethods.set([{ id: 8, nombre: 'Efectivo', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', activo: true }]);
    page.selectedSellerId = 1;
    page.selectedPaymentMethodId = 8;
    page.cashReceived = 20;
    api.createSale.mockImplementation(() => {
      events.push('save');
      return of(makeSale(42, new Date(), 'COMPLETADA', 14.16));
    });

    page.completeSale();

    expect(events).toEqual(['open', 'save', 'print']);
    expect(open).toHaveBeenCalledOnce();
    expect(page.cart()).toEqual([]);
    expect(page.cashReceived).toBeNull();
    expect(api.inventory).toHaveBeenCalled();
    expect(page.saleSubmitting()).toBe(false);
  });

  it('keeps a completed sale when the browser blocks the receipt popup', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const product = { id: 4, nombre: 'Leche', precioVenta: 12 } as Product;
    page.cart.set([{ product, quantity: 1 }]);
    page.sellers.set([{ id: 1, nombres: 'Ada', apellidos: 'Luz', activo: true } as Seller]);
    page.paymentMethods.set([{ id: 8, nombre: 'Efectivo', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', activo: true }]);
    page.selectedSellerId = 1;
    page.selectedPaymentMethodId = 8;
    page.cashReceived = 15;
    api.createSale.mockReturnValue(of(makeSale(44, new Date(), 'COMPLETADA', 14.16)));
    vi.spyOn(window, 'open').mockReturnValue(null);

    page.completeSale();

    expect(api.createSale).toHaveBeenCalledOnce();
    expect(page.cart()).toEqual([]);
    expect(page.notice()).toContain('registrada correctamente');
    expect(page.error()).toContain('La venta se guardó');
  });

  it('prints the saved business identity, currency, paper size, and ticket footer', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const sale = {
      ...makeSale(43, new Date('2026-01-02T10:00:00Z'), 'COMPLETADA', 15),
      detalles: [{
        producto: 'Café molido',
        cantidad: 1,
        precioUnitario: 15,
        subtotal: 15
      }]
    } as Sale;
    const write = vi.fn();
    page.settingsForm = {
      ...page.settingsForm,
      nombre: 'Bodega del Centro',
      moneda: 'PEN',
      simboloMoneda: 'S/.',
      mensajePieTicket: 'Gracias por su compra',
      tamanoPapel: '80'
    };

    expect(page.printReceipt(sale, makePrintWindow(write))).toBe(true);
    const document = write.mock.calls[0][0];
    expect(document).toContain('Bodega del Centro');
    expect(document).toContain('S/. 15.00');
    expect(document).toContain('@page{size:80mm');
    expect(document).toContain('Gracias por su compra');
  });

  it('shows an add toast and removes the selected product from the cart', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const product = { id: 21, nombre: 'Arroz', precioVenta: 4.5 } as Product;
    page.inventory.set([{ productoId: 21, stockActual: 3 } as InventoryItem]);

    page.addToCart(product);
    expect(page.cart()).toEqual([{ product, quantity: 1 }]);
    expect(page.notice()).toContain('Arroz agregado | S/ 4.50');
    expect(page.cartFeedback()).toBe(true);

    page.removeFromCart(product.id);
    expect(page.cart()).toEqual([]);
    expect(page.notice()).toContain('se quitó del carrito');
  });

  it('pulses the cart total only after a valid quantity update', () => {
    vi.useFakeTimers();
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const product = { id: 22, nombre: 'Leche', precioVenta: 3.2 } as Product;
    page.inventory.set([{ productoId: 22, stockActual: 3 } as InventoryItem]);

    try {
      page.addToCart(product);
      page.cartFeedback.set(false);
      page.changeQuantity(product.id, 2);

      expect(page.cart()).toEqual([{ product, quantity: 2 }]);
      expect(page.cartFeedback()).toBe(true);
      expect(page.cartFeedbackProductId()).toBe(product.id);

      page.cartFeedback.set(false);
      page.changeQuantity(product.id, 4);
      expect(page.cartFeedback()).toBe(false);
    } finally {
      page.ngOnDestroy();
      vi.useRealTimers();
    }
  });

  it('allows exact kilogram entry and adjusts it in 100 gram steps', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const product = {
      id: 23,
      nombre: 'Papa',
      precioVenta: 3.5,
      unidadVenta: 'KILOGRAMO'
    } as Product;
    page.inventory.set([{ productoId: 23, stockActual: 5 } as InventoryItem]);

    page.addToCart(product);
    page.changeQuantity(product.id, 1.25);

    expect(page.cart()[0].quantity).toBe(1.25);
    expect(page.cartSubtotal).toBe(4.38);

    page.changeQuantity(product.id, page.cart()[0].quantity + page.quantityStep(product));
    expect(page.cart()[0].quantity).toBe(1.35);
  });

  it('limits cart-row feedback to the product whose quantity changed', () => {
    vi.stubGlobal('MediaStream', class {});
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;
    page.section.set('pos');
    const first = { id: 41, nombre: 'Arroz', precioVenta: 4.5 } as Product;
    const second = { id: 42, nombre: 'Leche', precioVenta: 3.2 } as Product;
    page.inventory.set([
      { productoId: first.id, stockActual: 3 } as InventoryItem,
      { productoId: second.id, stockActual: 3 } as InventoryItem
    ]);

    page.addToCart(first);
    page.addToCart(second);
    page.changeQuantity(second.id, 2);
    fixture.detectChanges();

    const rows = Array.from(fixture.nativeElement.querySelectorAll('.pos-cart-line')) as HTMLElement[];
    expect(rows.map((row) => row.classList.contains('cart-line-feedback'))).toEqual([false, true]);
    fixture.destroy();
  });

  it('filters local sales by today, week, month, and all while excluding cancelled revenue', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const previousSunday = new Date(monday);
    previousSunday.setDate(previousSunday.getDate() - 1);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 12);
    const previousMonth = new Date(now.getFullYear(), now.getMonth(), 0, 12);
    const todaySale = makeSale(1, today, 'COMPLETADA', 20);
    const cancelledToday = makeSale(2, today, 'ANULADA', 50);
    const weekSale = makeSale(3, monday, 'COMPLETADA', 30);
    const outsideWeek = makeSale(4, previousSunday, 'COMPLETADA', 40);
    const outsideMonth = makeSale(5, previousMonth, 'COMPLETADA', 60);
    const monthSale = makeSale(6, monthStart, 'COMPLETADA', 10);
    todaySale.ganancia = 6;
    cancelledToday.ganancia = 20;
    weekSale.ganancia = 9;
    outsideWeek.ganancia = 12;
    outsideMonth.ganancia = 18;
    monthSale.ganancia = 3;
    page.sales.set([todaySale, cancelledToday, weekSale, outsideWeek, outsideMonth, monthSale]);
    const todayMatches = page.sales().filter((sale) => new Date(sale.fechaVenta).toDateString() === today.toDateString());
    const weekStart = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate());
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const monthMatches = page.sales().filter((sale) => {
      const date = new Date(sale.fechaVenta);
      return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    });

    page.selectSalesPeriod('TODAY');
    expect(page.filteredSales).toEqual(todayMatches);
    expect(page.filteredCompletedSalesCount).toBe(todayMatches.filter((sale) => sale.estado === 'COMPLETADA').length);
    expect(page.filteredSalesRevenue).toBe(todayMatches.filter((sale) => sale.estado === 'COMPLETADA').reduce((sum, sale) => sum + sale.total, 0));
    expect(page.filteredSalesProfit).toBe(6);

    page.selectSalesPeriod('WEEK');
    expect(page.filteredSales).toEqual(page.sales().filter((sale) => {
      const date = new Date(sale.fechaVenta);
      return date >= weekStart && date < weekEnd;
    }));
    expect(page.filteredSales).not.toContain(outsideWeek);

    page.selectSalesPeriod('MONTH');
    expect(page.filteredSales).toEqual(monthMatches);
    expect(page.filteredSales).not.toContain(outsideMonth);

    page.selectSalesPeriod('ALL');
    expect(page.filteredSales).toHaveLength(6);
    expect(page.filteredCompletedSalesCount).toBe(5);
    expect(page.filteredSalesRevenue).toBe(160);
    expect(page.filteredSalesProfit).toBe(48);
  });

  it('retains the selected sale as detail state and clears it when closed', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const sale = makeSale(9, new Date(), 'COMPLETADA', 18);

    page.openSaleDetails(sale);
    expect(page.selectedSale()).toBe(sale);

    page.closeSaleDetails();
    expect(page.selectedSale()).toBeNull();
  });

  it('combines the selected POS category with the catalog text search', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const coffee = { id: 1, categoriaId: 10, codigo: 'CAF-01', nombre: 'Café molido' } as Product;
    const tea = { id: 2, categoriaId: 20, codigo: 'TE-01', nombre: 'Té verde' } as Product;
    page.categories.set([
      { id: 10, nombre: 'Café', activo: true } as Category,
      { id: 20, nombre: 'Té', activo: true } as Category
    ]);
    page.products.set([coffee, tea]);

    page.selectPosCategory(10);
    page.searchTerm = 'molido';
    expect(page.filteredProducts).toEqual([coffee]);

    page.searchTerm = 'verde';
    expect(page.filteredProducts).toEqual([]);
    page.selectPosCategory(null);
    expect(page.filteredProducts).toEqual([tea]);
  });

  it('keeps product administration filters independent from POS search and category state', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const coffee = { id: 1, categoriaId: 10, codigo: 'CAF-01', nombre: 'Café molido' } as Product;
    const tea = { id: 2, categoriaId: 20, codigo: 'TE-01', nombre: 'Té verde' } as Product;
    page.products.set([coffee, tea]);

    page.selectPosCategory(10);
    page.searchTerm = 'molido';
    expect(page.filteredProducts).toEqual([coffee]);
    expect(page.filteredCatalogProducts).toEqual([coffee, tea]);

    page.catalogSearchTerm = 'verde';
    page.selectedCatalogCategoryId = 20;
    expect(page.filteredCatalogProducts).toEqual([tea]);

    page.searchTerm = 'no existe';
    page.selectPosCategory(null);
    expect(page.filteredProducts).toEqual([]);
    expect(page.filteredCatalogProducts).toEqual([tea]);
  });

  it('clears only active catalog filters and restores the complete result set', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const coffee = { id: 1, categoriaId: 10, codigo: 'CAF-01', nombre: 'Café molido' } as Product;
    const tea = { id: 2, categoriaId: 20, codigo: 'TE-01', nombre: 'Té verde' } as Product;
    page.products.set([coffee, tea]);
    page.catalogSearchTerm = 'molido';
    page.selectedCatalogCategoryId = 10;

    expect(page.hasCatalogFilters).toBe(true);
    expect(page.filteredCatalogProducts).toEqual([coffee]);

    page.clearCatalogFilters();

    expect(page.hasCatalogFilters).toBe(false);
    expect(page.filteredCatalogProducts).toEqual([coffee, tea]);
  });

  it('filters inventory by product categories when the category endpoint returns none', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const coffee = { id: 1, categoriaId: 10, categoriaNombre: 'Café', codigo: 'CAF-01', nombre: 'Café molido' } as Product;
    const tea = { id: 2, categoriaId: 20, categoriaNombre: 'Té', codigo: 'TE-01', nombre: 'Té verde' } as Product;
    const coffeeStock = { productoId: 1, producto: 'Café molido', codigo: 'CAF-01' } as InventoryItem;
    const teaStock = { productoId: 2, producto: 'Té verde', codigo: 'TE-01' } as InventoryItem;
    api.inventory.mockReturnValue(of([coffeeStock, teaStock]));
    api.products.mockReturnValue(of([coffee, tea]));
    api.inventoryMovements.mockReturnValue(of([]));
    api.categories.mockReturnValue(of([]));

    vi.stubGlobal('MediaStream', class {});
    page.ngOnInit();
    routeData.next({ section: 'inventario' });

    expect(page.categories()).toEqual([]);
    expect(page.inventoryCategories).toEqual([
      { id: 10, nombre: 'Café' },
      { id: 20, nombre: 'Té' }
    ]);

    page.selectedInventoryCategoryId = 10;
    expect(page.filteredInventory).toEqual([coffeeStock]);

    page.selectedInventoryCategoryId = null;
    page.inventorySearchTerm = 'TE-01';
    expect(page.filteredInventory).toEqual([teaStock]);

    page.selectedInventoryCategoryId = 20;
    expect(page.hasInventoryFilters).toBe(true);
    page.clearInventoryFilters();
    expect(page.hasInventoryFilters).toBe(false);
    expect(page.filteredInventory).toEqual([coffeeStock, teaStock]);
  });

  it('requires confirmation before registering an inventory movement and previews the resulting stock', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const product = { id: 15, nombre: 'Fideos', codigo: 'HDBS-21' } as Product;
    page.products.set([product]);
    page.inventory.set([{ productoId: 15, stockActual: 0 } as InventoryItem]);
    page.movementForm = { productoId: 15, tipo: 'ENTRADA', cantidad: 24, motivo: 'Compra a proveedor' };

    page.registerMovement();

    expect(page.inventoryMovementConfirmation()).toBe(true);
    expect(page.movementStockBefore).toBe(0);
    expect(page.movementStockAfter).toBe(24);
    expect(api.moveInventory).not.toHaveBeenCalled();

    page.confirmInventoryMovement();

    expect(api.moveInventory).toHaveBeenCalledWith({
      productoId: 15, tipo: 'ENTRADA', cantidad: 24, motivo: 'Compra a proveedor'
    });
    expect(page.inventoryMovementConfirmation()).toBe(false);
    expect(page.notice()).toContain('Stock actualizado');
  });

  it('does not send an inventory movement when its confirmation is cancelled', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.products.set([{ id: 16, nombre: 'Leche', codigo: 'L-1' } as Product]);
    page.movementForm = { productoId: 16, tipo: 'SALIDA', cantidad: 2, motivo: 'Merma' };

    page.registerMovement();
    page.cancelInventoryMovement();

    expect(api.moveInventory).not.toHaveBeenCalled();
    expect(page.inventoryMovementConfirmation()).toBe(false);
  });

  it('filters the movement product selector by code or product name', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const pasta = { id: 1, nombre: 'Fideos', codigo: 'HDBS-21' } as Product;
    const milk = { id: 2, nombre: 'Leche', codigo: 'L-1' } as Product;
    page.products.set([pasta, milk]);
    page.movementProductSearch = 'hdbs';

    expect(page.movementProducts).toEqual([pasta]);
  });

  it('separates out-of-stock items from positive stock at or below its minimum', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.inventory.set([
      { productoId: 1, producto: 'Fideos', stockActual: 0, stockMinimo: 5, stockBajo: true } as InventoryItem,
      { productoId: 2, producto: 'Leche', stockActual: 3, stockMinimo: 5, stockBajo: true } as InventoryItem,
      { productoId: 3, producto: 'Arroz', stockActual: 8, stockMinimo: 5, stockBajo: false } as InventoryItem
    ]);

    expect(page.outOfStockItems.map((item) => item.productoId)).toEqual([1]);
    expect(page.lowStockItems.map((item) => item.productoId)).toEqual([2]);
    expect(page.inventoryAlertsCount).toBe(2);
  });

  it('opens inventory on the movements view from a stock alert action', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.inventoryAlertsOpen.set(true);

    page.openInventoryMovements();

    expect(page.inventoryView()).toBe('movements');
    expect(page.inventoryAlertsOpen()).toBe(false);
  });

  it('provides a camera video target when the inventory scanner is open', () => {
    vi.stubGlobal('MediaStream', class {});
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;
    page.section.set('inventario');
    page.scannerOpen.set(true);
    page.scannerDialogVisible.set(true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.workspace-scanner-backdrop video')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.inventory-scanner')).not.toBeNull();
  });

  it('stops the scanner immediately and keeps its dialog mounted for the exit transition', () => {
    vi.useFakeTimers();
    vi.stubGlobal('MediaStream', class {});
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;
    page.section.set('inventario');
    page.scannerOpen.set(true);
    page.scannerDialogVisible.set(true);
    fixture.detectChanges();

    try {
      page.stopScanner();
      fixture.detectChanges();

      expect(page.scannerOpen()).toBe(false);
      expect(page.scannerClosing()).toBe(true);
      expect(page.scannerDialogVisible()).toBe(true);
      expect(fixture.nativeElement.querySelector('.workspace-scanner-backdrop.is-closing')).not.toBeNull();

      vi.advanceTimersByTime(199);
      expect(page.scannerClosing()).toBe(true);
      expect(page.scannerDialogVisible()).toBe(true);

      vi.advanceTimersByTime(1);
      fixture.detectChanges();
      expect(page.scannerClosing()).toBe(false);
      expect(page.scannerDialogVisible()).toBe(false);
      expect(fixture.nativeElement.querySelector('.workspace-scanner-backdrop')).toBeNull();
    } finally {
      fixture.destroy();
      vi.useRealTimers();
    }
  });

  it('lets the mobile photo picker choose from the gallery instead of forcing camera capture', () => {
    const fixture = TestBed.createComponent(WorkspacePage);
    fixture.componentInstance.section.set('productos');
    fixture.detectChanges();

    const photoInput = fixture.nativeElement.querySelector('.photo-picker input[type="file"]') as HTMLInputElement;
    expect(photoInput.getAttribute('capture')).toBeNull();
    expect(photoInput.accept).toBe('image/png,image/jpeg,image/webp');
  });

  it('keeps the POS catalog usable when categories fail and clears the status after a successful reload', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const product = { id: 7, categoriaId: 10, nombre: 'Café', activo: true } as Product;
    const category = { id: 10, nombre: 'Café', activo: true } as Category;
    api.products.mockReturnValue(of([product]));
    api.inventory.mockReturnValue(of([]));
    api.currentSeller.mockReturnValue(of({ id: 1, activo: true }));
    api.paymentMethods.mockReturnValue(of([]));
    api.categories
      .mockReturnValueOnce(throwError(() => new Error('categories unavailable')))
      .mockReturnValueOnce(of([category]));

    page.ngOnInit();
    routeData.next({ section: 'pos' });

    expect(page.products()).toEqual([product]);
    expect(page.filteredProducts).toEqual([product]);
    expect(page.categories()).toEqual([]);
    expect(page.posCategoryError()).toBe(
      'No se pudieron cargar las categorías. Puedes seguir usando el catálogo sin filtros por categoría.'
    );

    routeData.next({ section: 'pos' });

    expect(page.categories()).toEqual([category]);
    expect(page.posCategoryError()).toBe('');
  });

  it('uses the barcode lookup path to add a manually entered product', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const product = {
      id: 7,
      categoriaId: 10,
      codigo: 'CAF-01',
      codigoBarras: '123456',
      nombre: 'Café molido',
      precioVenta: 12.5
    } as Product;
    api.productByBarcode.mockReturnValue(of(product));
    page.inventory.set([{ productoId: product.id, stockActual: 3 } as InventoryItem]);
    page.manualBarcode = ' 123456 ';

    page.lookupManualBarcode();

    expect(api.productByBarcode).toHaveBeenCalledWith('123456');
    expect(page.cart()).toEqual([{ product, quantity: 1 }]);
    expect(page.manualLookupMessage()).toContain('se agregó al carrito');
  });

  it('shows manual barcode not-found feedback without scanner unmatched UI', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    api.productByBarcode.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    page.manualBarcode = ' 999999 ';

    page.lookupManualBarcode();

    expect(page.manualLookupMessage()).toBe('No se encontró un producto activo con este código.');
    expect(page.unmatchedBarcode()).toBe('');
  });

  it('lets a seller submit an unmatched scanned barcode for admin review', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    api.requestProductRegistration.mockReturnValue(of({
      codigoBarras: '999999',
      estado: 'PENDIENTE',
      yaExistia: false
    }));
    page.unmatchedBarcode.set('999999');

    page.requestProductRegistration();

    expect(api.requestProductRegistration).toHaveBeenCalledWith('999999');
    expect(page.productRegistrationRequestSentFor()).toBe('999999');
    expect(page.notice()).toContain('Solicitud enviada');
  });

  it('lets a seller request a product by name when catalog search has no matches', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    api.requestProductRegistrationByName.mockReturnValue(of({
      nombreSugerido: 'Papa',
      estado: 'PENDIENTE',
      yaExistia: false
    }));
    page.searchTerm = ' Papa ';

    page.requestProductRegistrationByName();

    expect(api.requestProductRegistrationByName).toHaveBeenCalledWith('Papa');
    expect(page.productRegistrationRequestSentFor()).toBe('name:papa');
    expect(page.notice()).toContain('Solicitud enviada');
  });

  it('lets an admin resolve pending product registration requests', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const request: ProductRegistrationRequest = {
      id: 21,
      codigoBarras: '999999',
      estado: 'PENDIENTE',
      vendedor: 'Hugo Candenas',
      correoVendedor: 'hugo@example.test',
      creadoEn: new Date().toISOString()
    };
    api.pendingProductRegistrationRequests
      .mockReturnValueOnce(of([request]))
      .mockReturnValueOnce(of([]));
    api.updateProductRegistrationRequest.mockReturnValue(of({ ...request, estado: 'ATENDIDA' }));

    page.loadProductRegistrationRequests();
    expect(page.productRegistrationRequests()).toEqual([request]);

    page.changeProductRegistrationRequestStatus(request, 'ATENDIDA');

    expect(api.updateProductRegistrationRequest).toHaveBeenCalledWith(21, 'ATENDIDA');
    expect(page.notice()).toContain('atendida');
    expect(page.productRegistrationRequests()).toEqual([]);
  });

  it('shows a product request action for sellers when a barcode is unknown', () => {
    vi.stubGlobal('MediaStream', class {});
    auth.hasRole.mockReturnValue(false);
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;
    page.section.set('pos');
    page.unmatchedBarcode.set('999999');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.pos-scanner-unmatched .small-action')?.textContent)
      .toContain('SOLICITAR REGISTRO');
    fixture.destroy();
  });

  it('keeps barcode input and scanner controls inline in the new-product form', () => {
    const fixture = TestBed.createComponent(WorkspacePage);
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.section.set('productos');
    fixture.detectChanges();

    const barcodeRow = root.querySelector('.barcode-field > span');
    expect(barcodeRow?.querySelector('input')).not.toBeNull();
    expect(barcodeRow?.querySelectorAll('button')).toHaveLength(2);
  });

  it('keeps seller requests collapsed so the product form stays easy to reach', () => {
    const fixture = TestBed.createComponent(WorkspacePage);
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.section.set('productos');
    fixture.detectChanges();

    expect((root.querySelector('.product-registration-requests') as HTMLDetailsElement)?.open).toBe(false);
    expect(root.querySelector('.new-product-form')).not.toBeNull();
    fixture.destroy();
  });

  it('shows daily revenue and profit from completed sales only', () => {
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;
    const createSale = (id: number, estado: string, total: number, ganancia: number) => ({
      id,
      numeroComprobante: `TEST-${id}`,
      fechaVenta: new Date().toISOString(),
      vendedorId: 1,
      vendedor: 'Vendedora',
      subtotal: total,
      descuento: 0,
      impuesto: 0,
      total,
      ganancia,
      estado,
      detalles: [],
      pagos: []
    });
    page.todaySales.set([
      createSale(1, 'COMPLETADA', 32, 11),
      createSale(2, 'ANULADA', 20, 8)
    ]);
    page.section.set('dashboard');
    fixture.detectChanges();

    expect(page.dailyTotal).toBe(32);
    expect(page.dailyProfit).toBe(11);
    expect(page.completedTodaySalesCount).toBe(1);
    const metricLabels = fixture.nativeElement.querySelectorAll('.dashboard-metrics .metric-label') as NodeListOf<HTMLElement>;
    expect(Array.from(metricLabels, (label) => label.textContent?.trim())).toEqual([
      'Ventas de hoy',
      'Ganancia de hoy',
      'Stock bajo',
      'Productos activos'
    ]);
    expect(fixture.nativeElement.textContent).not.toContain('Ventas realizadas hoy');
    fixture.destroy();
  });

  it('places unmatched barcode AGREGAR feedback outside the camera section', () => {
    vi.stubGlobal('MediaStream', class {});
    const fixture = TestBed.createComponent(WorkspacePage);
    const root = fixture.nativeElement as HTMLElement;
    const page = fixture.componentInstance;
    page.section.set('pos');
    page.unmatchedBarcode.set('999999');
    fixture.detectChanges();

    expect(root.querySelector('.pos-camera .pos-scanner-unmatched')).toBeNull();
    expect(root.querySelector('.pos-mobile > .pos-scanner-unmatched')).not.toBeNull();
    expect(root.querySelector('.pos-scanner-unmatched')?.textContent).toContain('AGREGAR');
  });

  it('preserves the saved-product toast through navigation to inventory', () => {
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;
    api.createProduct.mockReturnValue(of({
      id: 9,
      codigo: 'BOD-009',
      nombre: 'Aceite',
      categoriaId: 1,
      activo: true
    } as Product));
    page.ngOnInit();
    page.section.set('productos');
    page.productForm = {
      codigo: '',
      codigoBarras: '',
      nombre: 'Aceite',
      descripcion: '',
      imagen: '',
      stockInicial: 5,
      precioCompra: 10,
      precioVenta: 12,
      stockMinimo: 1,
      unidadVenta: 'UNIDAD',
      categoriaId: 1
    };

    page.createProduct();
    routeData.next({ section: 'inventario' });

    expect(page.notice()).toBe('Producto guardado.');
  });

  it('shows backend field validation details when product creation is rejected', () => {
    api.createProduct.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 400,
      error: {
        message: 'La solicitud contiene datos inválidos',
        validationErrors: { codigo: 'no debe estar en blanco' }
      }
    })));
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;
    page.productForm = {
      ...page.productForm,
      nombre: 'Producto de prueba',
      categoriaId: 1
    };

    page.createProduct();

    expect(page.error()).toContain('codigo: no debe estar en blanco');
  });

  it('excludes inactive categories from inventory chips', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.categories.set([
      { id: 1, nombre: 'bebidas', activo: true } as Category,
      { id: 2, nombre: 'Limpieza', activo: false } as Category
    ]);
    page.products.set([
      { id: 10, categoriaId: 1, categoriaNombre: 'bebidas', nombre: 'Agua', codigo: 'A1' } as Product,
      { id: 11, categoriaId: 2, categoriaNombre: 'Limpieza', nombre: 'Cloro', codigo: 'C1' } as Product
    ]);

    expect(page.inventoryCategories).toEqual([{ id: 1, nombre: 'Bebidas' }]);
  });

  it('reports pending-product request errors and skips loading for sellers', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const request: ProductRegistrationRequest = {
      id: 22,
      codigoBarras: '12345',
      estado: 'PENDIENTE',
      vendedor: 'Ada Luz',
      correoVendedor: 'ada@example.test',
      creadoEn: new Date().toISOString()
    };
    api.pendingProductRegistrationRequests
      .mockReturnValueOnce(of([request]))
      .mockReturnValueOnce(throwError(() => new HttpErrorResponse({
        status: 503,
        error: { message: 'Servicio temporalmente no disponible.' }
      })));

    page.loadProductRegistrationRequests();
    expect(page.productRegistrationRequests()).toEqual([request]);
    page.loadProductRegistrationRequests();
    expect(page.productRegistrationRequestsError()).toBe('Servicio temporalmente no disponible.');

    auth.hasRole.mockReturnValue(false);
    api.pendingProductRegistrationRequests.mockClear();
    page.loadProductRegistrationRequests();
    expect(api.pendingProductRegistrationRequests).not.toHaveBeenCalled();
  });

  it('exposes payment, role and cart summary states consistently', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.paymentMethods.set([
      { id: 1, nombre: 'Efectivo', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', activo: true },
      { id: 2, nombre: 'Yape', requiereReferencia: false, modoReferencia: 'OPCIONAL', activo: true },
      { id: 3, nombre: 'Tarjeta', requiereReferencia: true, modoReferencia: 'OBLIGATORIA', activo: true },
      { id: 4, nombre: 'Transferencia', requiereReferencia: true, modoReferencia: 'OBLIGATORIA', activo: true }
    ]);
    page.selectedPaymentMethodId = 2;
    expect(page.selectedPrimaryPaymentName).toBe('Yape');
    expect(page.isQrPayment).toBe(true);
    expect(page.showsPaymentReference()).toBe(true);
    expect(page.requiresPaymentReference()).toBe(false);
    expect(page.paymentMethodTone(' transferencia ')).toBe('other');
    expect(page.paymentMethodIcon('Yape')).toBe('Y');
    expect(page.selectedPaymentMethodName).toBe('Yape');

    page.selectPaymentMethod(4);
    expect(page.selectedAdditionalPaymentId).toBe(4);
    expect(page.requiresPaymentReference()).toBe(true);
    page.selectPaymentMethod(99);
    expect(page.selectedPaymentMethodId).toBe(4);
    expect(page.homePath).toBe('/dashboard');
    expect(page.canCreateSale).toBe(false);
    expect(page.canManageProducts()).toBe(true);
    expect(page.canManageSellers()).toBe(true);
    expect(page.canCancelSales()).toBe(true);
  });

  it('stops before requesting camera permissions when the page is not secure', async () => {
    vi.stubGlobal('isSecureContext', false);
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.section.set('inventario');

    await page.startScanner('inventory');

    expect(page.scannerError()).toContain('HTTPS');
    expect(page.error()).toContain('HTTPS');
    expect(page.scannerRunning()).toBe(false);
  });

  it('dismisses the POS sheet after a downward pointer drag', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(WorkspacePage);
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.section.set('pos');
    fixture.detectChanges();
    const sheet = root.querySelector('.pos-menu-sheet') as HTMLDetailsElement;
    const heading = sheet.querySelector('.pos-sheet-heading') as HTMLElement;
    const panel = sheet.querySelector('.pos-sheet-panel') as HTMLElement;
    sheet.open = true;
    Object.defineProperty(heading, 'setPointerCapture', { value: vi.fn() });
    const dispatchPointer = (type: string, clientY: number) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperties(event, {
        isPrimary: { value: true },
        button: { value: 0 },
        pointerId: { value: 1 },
        clientY: { value: clientY }
      });
      heading.dispatchEvent(event);
    };

    try {
      dispatchPointer('pointerdown', 100);
      dispatchPointer('pointermove', 180);
      expect(panel.style.transform).toBe('translate3d(0, 80px, 0)');
      dispatchPointer('pointerup', 180);
      vi.runAllTimers();
      expect(sheet.open).toBe(false);
    } finally {
      fixture.destroy();
      vi.useRealTimers();
    }
  });

  it('rejects invalid and oversized product and payment QR images', () => {
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;
    const root = fixture.nativeElement as HTMLElement;
    page.section.set('productos');
    fixture.detectChanges();

    const productImage = root.querySelector<HTMLInputElement>('.new-product-form input[type="file"]');
    expect(productImage).not.toBeNull();
    const dispatchFile = (input: HTMLInputElement, file: File) => {
      Object.defineProperty(input, 'files', { configurable: true, value: [file] });
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    dispatchFile(productImage!, new File(['x'], 'notes.txt', { type: 'text/plain' }));
    expect(page.productImageError()).toBe('Formato no permitido. Usa PNG, JPEG o WebP.');
    dispatchFile(productImage!, new File([new Uint8Array(512 * 1024 + 1)], 'large.png', { type: 'image/png' }));
    expect(page.productImageError()).toBe('La imagen supera el límite de 512 KiB.');

    page.section.set('configuracion');
    page.togglePaymentSettings();
    fixture.detectChanges();
    const qrImage = root.querySelector<HTMLInputElement>('.qr-image-input');
    expect(qrImage).not.toBeNull();
    dispatchFile(qrImage!, new File(['x'], 'notes.txt', { type: 'text/plain' }));
    expect(page.qrImageError()).toBe('Selecciona una imagen PNG, JPEG o WebP.');
    dispatchFile(qrImage!, new File([new Uint8Array(512 * 1024 + 1)], 'large.png', { type: 'image/png' }));
    expect(page.qrImageError()).toBe('La imagen debe pesar 512 KiB o menos.');
    fixture.destroy();
  });

  it('handles quick seller selection, barcode keypad edits, and settings accordions', () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    const first = { id: 1, nombres: 'Ada', apellidos: 'Luz', activo: true } as Seller;
    const second = { id: 2, nombres: 'Hugo', apellidos: 'Sol', activo: true } as Seller;
    page.sellers.set([first, second]);
    page.selectedSellerId = 99;

    page.openQuickSellerPicker();
    expect(page.quickSellerCandidateId).toBe(1);
    page.selectQuickSeller(99);
    expect(page.quickSellerPickerOpen()).toBe(true);
    page.selectQuickSeller(2);
    expect(page.selectedSellerId).toBe(2);
    expect(page.quickSellerPickerOpen()).toBe(false);

    page.productForm.codigoBarras = '12';
    page.openBarcodeKeypad();
    page.appendBarcodeDigit('3');
    page.deleteBarcodeDigit();
    expect(page.productForm.codigoBarras).toBe('12');
    page.closeBarcodeKeypad();
    expect(page.barcodeKeypadOpen()).toBe(false);

    page.toggleBusinessData();
    page.togglePrinterHelp();
    page.toggleSubscription();
    page.togglePaymentSettings();
    page.toggleSellersSettings();
    page.toggleCategoriesSettings();
    expect(page.businessDataExpanded()).toBe(true);
    expect(page.printerHelpExpanded()).toBe(true);
    expect(page.subscriptionExpanded()).toBe(true);
    expect(page.paymentSettingsExpanded()).toBe(true);
    expect(page.sellersSettingsExpanded()).toBe(true);
    expect(page.categoriesSettingsExpanded()).toBe(true);
  });

  it('closes modal backdrops with accessible buttons', () => {
    const fixture = TestBed.createComponent(WorkspacePage);
    const page = fixture.componentInstance;

    page.section.set('productos');
    page.barcodeKeypadOpen.set(true);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.barcode-keypad-dismiss') as HTMLButtonElement).click();
    expect(page.barcodeKeypadOpen()).toBe(false);

    page.section.set('metodos-pago');
    page.paymentEditorOpen.set(true);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.payment-dialog-dismiss') as HTMLButtonElement).click();
    expect(page.paymentEditorOpen()).toBe(false);

    page.inventoryMovementConfirmation.set(true);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.inventory-confirm-dismiss') as HTMLButtonElement).click();
    expect(page.inventoryMovementConfirmation()).toBe(false);
  });

  it('ignores scanner control changes without an active camera track', async () => {
    const page = TestBed.runInInjectionContext(() => new WorkspacePage());
    page.scannerTorchSupported.set(false);
    await page.toggleScannerTorch();
    await page.toggleScannerPause();
    await page.changeScannerCamera('rear-camera');

    expect(page.selectedCameraId()).toBe('rear-camera');
    expect(page.scannerRunning()).toBe(false);
    expect(page.scannerTorchEnabled()).toBe(false);
  });
});
