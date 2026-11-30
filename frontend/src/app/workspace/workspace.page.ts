import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, NgZone, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { finalize, forkJoin } from 'rxjs';
import { AuthService } from '../core/auth.service';
import {
  Category,
  BusinessConfiguration,
  InventoryItem,
  InventoryMovement,
  PaymentMethod,
  PosApiService,
  Product,
  Sale,
  Seller,
  SalesReport
} from '../core/pos-api.service';

interface CartLine {
  product: Product;
  quantity: number;
}

@Component({
  selector: 'app-workspace-page',
  standalone: true,
  imports: [CommonModule, FormsModule, CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './workspace.page.html'
})
export class WorkspacePage implements OnInit, OnDestroy {
  private readonly api = inject(PosApiService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private barcodeReader?: BrowserMultiFormatReader;
  private scannerControls?: IScannerControls;
  private scannerSession = 0;
  private barcodeLookupPending = false;
  private lastScannedBarcode = '';
  private lastScannedAt = 0;

  @ViewChild('scannerVideo') private scannerVideo?: ElementRef<HTMLVideoElement>;

  readonly section = signal('dashboard');
  readonly loading = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly categories = signal<Category[]>([]);
  readonly products = signal<Product[]>([]);
  readonly inventory = signal<InventoryItem[]>([]);
  readonly inventoryMovements = signal<InventoryMovement[]>([]);
  readonly sellers = signal<Seller[]>([]);
  readonly paymentMethods = signal<PaymentMethod[]>([]);
  readonly allPaymentMethods = signal<PaymentMethod[]>([]);
  readonly sales = signal<Sale[]>([]);
  readonly cart = signal<CartLine[]>([]);
  readonly todaySales = signal<Sale[]>([]);
  readonly report = signal<SalesReport | null>(null);
  readonly businessConfiguration = signal<BusinessConfiguration | null>(null);
  readonly scannerOpen = signal(false);
  readonly scannerRunning = signal(false);
  readonly scannerPaused = signal(false);
  readonly scannerMessage = signal('');
  readonly scannerError = signal('');
  readonly scannerCameras = signal<MediaDeviceInfo[]>([]);
  readonly selectedCameraId = signal('');
  readonly unmatchedBarcode = signal('');
  searchTerm = '';
  reportEnd = this.dateInput(new Date());
  reportStart = this.dateInput(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  settingsForm: BusinessConfiguration = {
    nombre: '',
    identificacionFiscal: '',
    direccion: '',
    telefono: '',
    correo: '',
    moneda: 'PEN',
    actualizadoEn: null
  };

  categoryForm = { nombre: '', descripcion: '' };
  editingCategoryId: number | null = null;
  editingProductId: number | null = null;
  productForm = {
    codigo: '',
    codigoBarras: '',
    nombre: '',
    descripcion: '',
    precioCompra: 0,
    precioVenta: 0,
    stockMinimo: 0,
    categoriaId: 0
  };
  movementForm: {
    productoId: number;
    tipo: 'ENTRADA' | 'SALIDA';
    cantidad: number;
    motivo: string;
  } = { productoId: 0, tipo: 'ENTRADA', cantidad: 1, motivo: '' };
  sellerForm = { identidadKeycloak: '', nombres: '', apellidos: '', correo: '' };
  paymentMethodForm = { nombre: '', requiereReferencia: false };
  editingPaymentMethodId: number | null = null;
  selectedSellerId = 0;
  selectedPaymentMethodId = 0;
  paymentReference = '';
  saleDiscount = 0;

  ngOnInit(): void {
    this.route.data.subscribe((data) => {
      const section = String(data['section'] ?? 'dashboard');
      if (section !== 'pos') {
        this.stopScanner();
      }
      this.section.set(section);
      this.loadSection();
    });
    this.route.queryParamMap.subscribe((params) => {
      const barcode = params.get('codigoBarras');
      if (barcode) {
        this.productForm = { ...this.productForm, codigoBarras: barcode };
      }
    });
  }

  ngOnDestroy(): void {
    this.stopScanner();
  }

  get filteredProducts(): Product[] {
    const term = this.searchTerm.trim().toLowerCase();
    return this.products().filter((product) =>
      !term || `${product.nombre} ${product.codigo} ${product.codigoBarras ?? ''}`.toLowerCase().includes(term)
    );
  }

  get cartSubtotal(): number {
    return this.cart().reduce((sum, line) => sum + line.product.precioVenta * line.quantity, 0);
  }

  get cartTotal(): number {
    return Math.max(0, this.cartSubtotal - Number(this.saleDiscount || 0));
  }

  get lowStockCount(): number {
    return this.inventory().filter((item) => item.stockBajo).length;
  }

  get dailyTotal(): number {
    return this.todaySales().filter((sale) => sale.estado === 'COMPLETADA')
      .reduce((sum, sale) => sum + sale.total, 0);
  }

  get completedSalesTotal(): number {
    return this.sales().filter((sale) => this.isCompleted(sale))
      .reduce((sum, sale) => sum + sale.total, 0);
  }

  isLowStock(item: InventoryItem): boolean {
    return item.stockBajo;
  }

  isCompleted(sale: Sale): boolean {
    return sale.estado === 'COMPLETADA';
  }

  isCancelled(sale: Sale): boolean {
    return sale.estado === 'ANULADA';
  }

  stockFor(productId: number): number {
    return this.inventory().find((item) => item.productoId === productId)?.stockActual ?? 0;
  }

  requiresPaymentReference(): boolean {
    return this.paymentMethods().find((method) => method.id === this.selectedPaymentMethodId)?.requiereReferencia ?? false;
  }

  paymentNames(sale: Sale): string {
    return sale.pagos.map((payment) => payment.metodoPago).join(', ');
  }

  totalUnits(sale: Sale): number {
    return sale.detalles.reduce((sum, line) => sum + line.cantidad, 0);
  }

  canManageProducts(): boolean {
    return this.auth.hasRole('ADMIN');
  }

  private loadSection(): void {
    this.error.set('');
    this.notice.set('');
    switch (this.section()) {
      case 'dashboard':
        this.loadDashboard();
        break;
      case 'categorias':
        this.loadCatalog();
        break;
      case 'productos':
        this.loadCatalog();
        break;
      case 'inventario':
        this.loadInventory();
        break;
      case 'pos':
        this.loadPos();
        break;
      case 'ventas':
        this.loadSales();
        break;
      case 'reportes':
        this.loadReport();
        break;
      case 'vendedores':
        this.sellerForm.identidadKeycloak = this.auth.subject;
        this.loadSellers();
        break;
      case 'metodos-pago':
        this.loadPaymentMethodsAdmin();
        break;
      case 'configuracion':
        this.loadConfiguration();
        break;
    }
  }

  private loadDashboard(): void {
    this.loading.set(true);
    forkJoin({
      products: this.api.products(),
      inventory: this.api.inventory(),
      sales: this.api.sales()
    }).subscribe({
      next: ({ products, inventory, sales }) => {
        this.products.set(products);
        this.inventory.set(inventory);
        const today = new Date().toDateString();
        this.todaySales.set(sales.filter((sale) => new Date(sale.fechaVenta).toDateString() === today));
        this.sales.set(sales);
        this.loading.set(false);
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  private loadCatalog(): void {
    this.loading.set(true);
    forkJoin({ products: this.api.products(), categories: this.api.categories() }).subscribe({
      next: ({ products, categories }) => {
        this.products.set(products);
        this.categories.set(categories);
        if (this.productForm.categoriaId === 0 && categories.length) {
          this.productForm.categoriaId = categories[0].id;
        }
        this.loading.set(false);
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  private loadInventory(): void {
    this.loading.set(true);
    forkJoin({
      inventory: this.api.inventory(),
      products: this.api.products(),
      movements: this.api.inventoryMovements()
    }).subscribe({
      next: ({ inventory, products, movements }) => {
        this.inventory.set(inventory);
        this.products.set(products);
        this.inventoryMovements.set(movements);
        if (!this.movementForm.productoId && products.length) {
          this.movementForm.productoId = products[0].id;
        }
        this.loading.set(false);
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  private loadPos(): void {
    this.loading.set(true);
    forkJoin({
      products: this.api.products(),
      inventory: this.api.inventory(),
      seller: this.api.currentSeller(),
      paymentMethods: this.api.paymentMethods()
    }).subscribe({
      next: ({ products, inventory, seller, paymentMethods }) => {
        this.products.set(products.filter((product) => product.activo));
        this.inventory.set(inventory);
        this.sellers.set(seller.activo ? [seller] : []);
        this.paymentMethods.set(paymentMethods);
        this.selectedSellerId ||= this.sellers()[0]?.id ?? 0;
        this.selectedPaymentMethodId ||= paymentMethods[0]?.id ?? 0;
        this.loading.set(false);
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  private loadSales(): void {
    this.loading.set(true);
    this.api.sales().subscribe({
      next: (sales) => {
        this.sales.set(sales);
        this.loading.set(false);
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  private loadSellers(): void {
    this.loading.set(true);
    this.api.sellers().subscribe({
      next: (sellers) => {
        this.sellers.set(sellers);
        this.loading.set(false);
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  private loadPaymentMethodsAdmin(): void {
    this.loading.set(true);
    this.api.allPaymentMethods().subscribe({
      next: (methods) => {
        this.allPaymentMethods.set(methods);
        this.loading.set(false);
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  private loadReport(): void {
    this.loading.set(true);
    this.api.salesReport(this.reportStart, this.reportEnd).subscribe({
      next: (report) => {
        this.report.set(report);
        this.loading.set(false);
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  private loadConfiguration(): void {
    this.loading.set(true);
    this.api.businessConfiguration().subscribe({
      next: (configuration) => {
        this.businessConfiguration.set(configuration);
        this.settingsForm = { ...configuration };
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        if (error instanceof HttpErrorResponse && error.status === 404) {
          this.businessConfiguration.set(null);
          this.notice.set('Configura los datos del negocio y guárdalos para usar en los comprobantes.');
          return;
        }
        this.fail(error);
      }
    });
  }

  createCategory(): void {
    const request = this.editingCategoryId
      ? this.api.updateCategory(this.editingCategoryId, this.categoryForm)
      : this.api.createCategory(this.categoryForm);
    request.subscribe({
      next: () => {
        this.categoryForm = { nombre: '', descripcion: '' };
        this.editingCategoryId = null;
        this.notice.set('Categoría guardada.');
        this.loadCatalog();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  editCategory(category: Category): void {
    this.editingCategoryId = category.id;
    this.categoryForm = { nombre: category.nombre, descripcion: category.descripcion ?? '' };
  }

  cancelCategoryEdit(): void {
    this.editingCategoryId = null;
    this.categoryForm = { nombre: '', descripcion: '' };
  }

  toggleCategory(category: Category): void {
    const active = !category.activo;
    if (category.activo && !window.confirm(`¿Desactivar la categoría "${category.nombre}"?`)) return;
    this.api.setCategoryActive(category.id, active).subscribe({
      next: () => {
        this.notice.set(active ? 'Categoría activada.' : 'Categoría desactivada.');
        this.loadCatalog();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  createProduct(): void {
    const request = this.editingProductId
      ? this.api.updateProduct(this.editingProductId, this.productForm)
      : this.api.createProduct(this.productForm);
    request.subscribe({
      next: () => {
        const categoryId = this.productForm.categoriaId;
        this.productForm = {
          codigo: '', codigoBarras: '', nombre: '', descripcion: '',
          precioCompra: 0, precioVenta: 0, stockMinimo: 0,
          categoriaId: categoryId
        };
        this.editingProductId = null;
        this.notice.set('Producto guardado.');
        this.loadCatalog();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  editProduct(product: Product): void {
    this.editingProductId = product.id;
    this.productForm = {
      codigo: product.codigo,
      codigoBarras: product.codigoBarras ?? '',
      nombre: product.nombre,
      descripcion: product.descripcion ?? '',
      precioCompra: product.precioCompra,
      precioVenta: product.precioVenta,
      stockMinimo: product.stockMinimo,
      categoriaId: product.categoriaId
    };
  }

  toggleProduct(product: Product): void {
    const active = !product.activo;
    if (product.activo && !window.confirm(`¿Desactivar el producto "${product.nombre}"?`)) return;
    this.api.setProductActive(product.id, active).subscribe({
      next: () => {
        this.notice.set(active ? 'Producto activado.' : 'Producto desactivado.');
        this.loadCatalog();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  cancelProductEdit(): void {
    this.editingProductId = null;
    this.productForm = {
      codigo: '', codigoBarras: '', nombre: '', descripcion: '',
      precioCompra: 0, precioVenta: 0, stockMinimo: 0,
      categoriaId: this.categories()[0]?.id ?? 0
    };
  }

  registerMovement(): void {
    this.api.moveInventory(this.movementForm).subscribe({
      next: () => {
        this.notice.set('Movimiento de inventario registrado.');
        this.loadInventory();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  createSeller(): void {
    this.api.createSeller(this.sellerForm).subscribe({
      next: () => {
        this.sellerForm = { identidadKeycloak: '', nombres: '', apellidos: '', correo: '' };
        this.notice.set('Vendedor registrado.');
        this.loadSellers();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  toggleSeller(seller: Seller): void {
    this.api.setSellerActive(seller.id, !seller.activo).subscribe({
      next: () => {
        this.notice.set(seller.activo ? 'Vendedor desactivado.' : 'Vendedor activado.');
        this.loadSellers();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  savePaymentMethod(): void {
    const request = this.editingPaymentMethodId
      ? this.api.updatePaymentMethod(this.editingPaymentMethodId, this.paymentMethodForm)
      : this.api.createPaymentMethod(this.paymentMethodForm);
    request.subscribe({
      next: () => {
        this.paymentMethodForm = { nombre: '', requiereReferencia: false };
        this.editingPaymentMethodId = null;
        this.notice.set('Método de pago guardado.');
        this.loadPaymentMethodsAdmin();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  editPaymentMethod(method: PaymentMethod): void {
    this.editingPaymentMethodId = method.id;
    this.paymentMethodForm = {
      nombre: method.nombre,
      requiereReferencia: method.requiereReferencia
    };
  }

  cancelPaymentEdit(): void {
    this.editingPaymentMethodId = null;
    this.paymentMethodForm = { nombre: '', requiereReferencia: false };
  }

  togglePaymentMethod(method: PaymentMethod): void {
    this.api.setPaymentMethodActive(method.id, !method.activo).subscribe({
      next: () => {
        this.notice.set(method.activo ? 'Método de pago desactivado.' : 'Método de pago activado.');
        this.loadPaymentMethodsAdmin();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  saveConfiguration(): void {
    this.api.saveBusinessConfiguration({
      ...this.settingsForm,
      moneda: this.settingsForm.moneda.trim().toUpperCase()
    }).subscribe({
      next: (configuration) => {
        this.businessConfiguration.set(configuration);
        this.settingsForm = { ...configuration };
        this.notice.set('Configuración del negocio guardada.');
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  refreshReport(): void {
    this.error.set('');
    this.loadReport();
  }

  async startScanner(): Promise<void> {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      this.scannerError.set('La cámara requiere una conexión HTTPS segura. En el teléfono, abre la aplicación mediante su dirección HTTPS.');
      return;
    }
    if (this.scannerRunning()) return;

    const session = ++this.scannerSession;
    this.scannerError.set('');
    this.scannerOpen.set(true);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    if (session !== this.scannerSession) return;
    const video = this.scannerVideo?.nativeElement;
    if (!video) {
      this.scannerOpen.set(false);
      this.scannerError.set('No se pudo preparar la vista de la cámara. Intenta de nuevo.');
      return;
    }

    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser');
      this.barcodeReader ??= new BrowserMultiFormatReader();
      const permissionStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } }
      });
      permissionStream.getTracks().forEach((track) => track.stop());
      if (session !== this.scannerSession) return;
      const cameras = await BrowserMultiFormatReader.listVideoInputDevices();
      if (session !== this.scannerSession) return;
      if (!cameras.length) {
        throw new Error('No se detectó una cámara disponible en este dispositivo.');
      }
      this.scannerCameras.set(cameras);
      const preferredCamera = this.selectedCameraId()
        || cameras.find((camera) => /back|rear|environment|trasera|posterior/i.test(camera.label))?.deviceId
        || cameras[0].deviceId;
      this.selectedCameraId.set(preferredCamera);
      const controls = await this.barcodeReader.decodeFromVideoDevice(
        preferredCamera,
        video,
        (result, decodeError) => {
          if (result) {
            this.zone.run(() => this.handleScannedBarcode(result.getText()));
          } else if (decodeError?.name === 'NotFoundException') {
            if (Date.now() - this.lastScannedAt > 1500) {
              this.lastScannedBarcode = '';
            }
          } else if (decodeError && decodeError.name !== 'NotFoundException') {
            this.zone.run(() => this.scannerError.set('No se pudo leer el código. Ajusta la cámara e inténtalo otra vez.'));
          }
        }
      );
      if (session !== this.scannerSession) {
        controls.stop();
        this.releaseScannerStream();
        return;
      }
      this.scannerControls = controls;
      this.scannerRunning.set(true);
      this.scannerPaused.set(false);
      this.scannerMessage.set('Apunta la cámara al código de barras del producto.');
    } catch (error) {
      if (session !== this.scannerSession) return;
      this.stopScanner();
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        this.scannerError.set('Permite el acceso a la cámara en el navegador y vuelve a intentarlo.');
      } else if (error instanceof DOMException && error.name === 'NotFoundError') {
        this.scannerError.set('Este dispositivo no tiene una cámara disponible.');
      } else {
        this.scannerError.set(error instanceof Error ? error.message : 'No se pudo iniciar la cámara.');
      }
    }
  }

  stopScanner(): void {
    this.scannerSession += 1;
    this.scannerControls?.stop();
    this.scannerControls = undefined;
    this.releaseScannerStream();
    this.scannerOpen.set(false);
    this.scannerRunning.set(false);
    this.scannerPaused.set(false);
  }

  async changeScannerCamera(cameraId: string): Promise<void> {
    this.selectedCameraId.set(cameraId);
    if (!this.scannerRunning()) return;
    this.scannerControls?.stop();
    this.scannerControls = undefined;
    this.releaseScannerStream();
    this.scannerRunning.set(false);
    await this.startScanner();
  }

  async toggleScannerPause(): Promise<void> {
    const video = this.scannerVideo?.nativeElement;
    if (!video || !this.scannerRunning()) return;
    if (this.scannerPaused()) {
      try {
        await video.play();
        this.scannerPaused.set(false);
        this.scannerMessage.set('Apunta la cámara al código de barras del producto.');
      } catch {
        this.scannerError.set('No se pudo reanudar la cámara. Intenta iniciarla de nuevo.');
      }
      return;
    }
    video.pause();
    this.scannerPaused.set(true);
    this.scannerMessage.set('Escaneo pausado.');
  }

  registerScannedProduct(): void {
    const codigoBarras = this.unmatchedBarcode();
    if (!codigoBarras || !this.canManageProducts()) return;
    this.stopScanner();
    void this.router.navigate(['/productos'], { queryParams: { codigoBarras } });
  }

  private handleScannedBarcode(rawBarcode: string): void {
    const codigoBarras = rawBarcode.trim();
    const now = Date.now();
    if (!this.scannerOpen() || this.scannerPaused() || !codigoBarras
      || this.barcodeLookupPending || codigoBarras === this.lastScannedBarcode) {
      return;
    }
    this.lastScannedBarcode = codigoBarras;
    this.lastScannedAt = now;
    this.barcodeLookupPending = true;
    this.scannerError.set('');
    this.unmatchedBarcode.set('');
    this.scannerMessage.set(`Buscando el código ${codigoBarras}…`);
    this.api.productByBarcode(codigoBarras).pipe(
      finalize(() => this.barcodeLookupPending = false)
    ).subscribe({
      next: (product) => {
        this.error.set('');
        this.addToCart(product);
        if (!this.error()) {
          this.notice.set(`${product.nombre} se agregó al carrito.`);
          this.scannerMessage.set(`${product.nombre} agregado. Puedes escanear otro producto.`);
        } else {
          this.scannerMessage.set('Código reconocido, pero revisa el stock disponible.');
        }
      },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) {
          this.unmatchedBarcode.set(codigoBarras);
          this.scannerMessage.set('No se encontró un producto activo con este código.');
          return;
        }
        const body = error instanceof HttpErrorResponse
          ? error.error as { message?: string } | null
          : null;
        this.scannerError.set(body?.message ?? 'No se pudo consultar el producto. Verifica la conexión con el backend.');
      }
    });
  }

  private releaseScannerStream(): void {
    const video = this.scannerVideo?.nativeElement;
    if (video?.srcObject instanceof MediaStream) {
      video.srcObject.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
    }
    video?.pause();
  }

  addToCart(product: Product): void {
    const stock = this.inventory().find((item) => item.productoId === product.id)?.stockActual ?? 0;
    const existing = this.cart().find((line) => line.product.id === product.id);
    if ((existing?.quantity ?? 0) + 1 > stock) {
      this.error.set(`Stock insuficiente para ${product.nombre}. Disponible: ${stock}.`);
      return;
    }
    this.error.set('');
    this.cart.update((lines) => {
      const current = lines.find((line) => line.product.id === product.id);
      return current
        ? lines.map((line) => line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line)
        : [...lines, { product, quantity: 1 }];
    });
  }

  changeQuantity(productId: number, quantity: number): void {
    const stock = this.inventory().find((item) => item.productoId === productId)?.stockActual ?? 0;
    if (quantity <= 0) {
      this.removeFromCart(productId);
      return;
    }
    if (quantity > stock) {
      this.error.set(`La cantidad supera el stock disponible (${stock}).`);
      return;
    }
    this.error.set('');
    this.cart.update((lines) => lines.map((line) =>
      line.product.id === productId ? { ...line, quantity } : line
    ));
  }

  removeFromCart(productId: number): void {
    this.cart.update((lines) => lines.filter((line) => line.product.id !== productId));
  }

  completeSale(): void {
    if (!this.cart().length || !this.selectedSellerId || !this.selectedPaymentMethodId) {
      this.error.set('Selecciona un vendedor, un método de pago y agrega productos.');
      return;
    }
    const method = this.paymentMethods().find((item) => item.id === this.selectedPaymentMethodId);
    if (method?.requiereReferencia && !this.paymentReference.trim()) {
      this.error.set(`El método ${method.nombre} necesita una referencia.`);
      return;
    }
    this.api.createSale({
      vendedorId: this.selectedSellerId,
      descuento: Number(this.saleDiscount || 0),
      detalles: this.cart().map((line) => ({
        productoId: line.product.id,
        cantidad: line.quantity
      })),
      pagos: [{
        metodoPagoId: this.selectedPaymentMethodId,
        monto: Number(this.cartTotal.toFixed(2)),
        referencia: this.paymentReference.trim() || null
      }]
    }).subscribe({
      next: (sale) => {
        this.cart.set([]);
        this.saleDiscount = 0;
        this.paymentReference = '';
        this.notice.set(`Venta ${sale.numeroComprobante} registrada correctamente.`);
        this.loadPos();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  cancelSale(sale: Sale): void {
    const motivo = window.prompt(`Motivo para anular ${sale.numeroComprobante}:`);
    if (!motivo?.trim()) return;
    this.api.cancelSale(sale.id, motivo.trim()).subscribe({
      next: () => {
        this.notice.set(`Venta ${sale.numeroComprobante} anulada y stock restituido.`);
        this.loadSales();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  printReceipt(sale: Sale): void {
    const receipt = [
      'BODEGA POS',
      `Comprobante: ${sale.numeroComprobante}`,
      `Fecha: ${new Date(sale.fechaVenta).toLocaleString('es-PE')}`,
      `Vendedor: ${sale.vendedor}`,
      '------------------------------',
      ...sale.detalles.map((line) =>
        `${line.producto} x ${line.cantidad} = S/ ${line.subtotal.toFixed(2)}`
      ),
      '------------------------------',
      `Total: S/ ${sale.total.toFixed(2)}`
    ].join('\n');
    const printWindow = window.open('', '_blank', 'width=420,height=640');
    if (!printWindow) {
      this.error.set('El navegador bloqueó la ventana de impresión. Permite ventanas emergentes para imprimir.');
      return;
    }
    printWindow.document.write(`<pre style="font:14px monospace;white-space:pre-wrap">${this.escapeHtml(receipt)}</pre>`);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  }

  printPage(): void {
    window.print();
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character] ?? character);
  }

  private dateInput(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private fail(error: unknown): void {
    this.loading.set(false);
    if (error instanceof HttpErrorResponse) {
      const body = error.error as { message?: string } | null;
      this.error.set(body?.message ?? `La API respondió con error ${error.status}. Verifica que el backend esté ejecutándose.`);
      return;
    }
    this.error.set('Ocurrió un error inesperado al comunicarse con el sistema.');
  }
}
