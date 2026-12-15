import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, HostListener, NgZone, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { BrowserMultiFormatOneDReader, IScannerControls } from '@zxing/browser';
import { finalize } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { PosCartFacade } from '../core/pos-cart.facade';
import { WorkspaceBusinessFacade, type PrimaryPaymentName, type SalesPeriod } from './workspace-business.facade';
import { WorkspaceDataFacade } from './workspace-data.facade';
import { OptionPickerComponent, type OptionPickerItem } from '../shared/option-picker.component';
import {
  Category,
  BusinessConfiguration,
  InventoryItem,
  InventoryMovement,
  PaymentMethod,
  PaymentReferenceMode,
  ProductRegistrationRequest,
  ProductRegistrationRequestState,
  Product,
  ProductRequest,
  Sale,
  Seller
} from '../core/pos-api.service';

type ScannerPurpose = 'pos' | 'inventory' | 'product';

interface PrimaryPaymentOption {
  name: PrimaryPaymentName;
  icon: string;
  className: string;
}

const PRIMARY_PAYMENT_OPTIONS: PrimaryPaymentOption[] = [
  { name: 'Efectivo', icon: '$', className: 'cash' },
  { name: 'Yape', icon: 'Y', className: 'yape' },
  { name: 'Plin', icon: 'P', className: 'plin' },
  { name: 'Tarjeta', icon: '', className: 'card' }
];

const BASE_CATEGORIES = [
  'Alimentos',
  'Bebidas',
  'Cuidado Personal',
  'Limpieza',
  'L\u00e1cteos',
  'Otros',
  'Panader\u00eda',
  'Snacks'
];

const TRANSIENT_MESSAGE_DURATION_MS = 2000;

@Component({
  selector: 'app-workspace-page',
  standalone: true,
  imports: [CommonModule, FormsModule, CurrencyPipe, DatePipe, RouterLink, OptionPickerComponent],
  templateUrl: './workspace.page.html'
})
export class WorkspacePage implements OnInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly cartFacade = inject(PosCartFacade);
  private readonly business = inject(WorkspaceBusinessFacade);
  private readonly data = inject(WorkspaceDataFacade);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private barcodeReader?: BrowserMultiFormatOneDReader;
  private scannerControls?: IScannerControls;
  private scannerSession = 0;
  private scannerPurpose: ScannerPurpose = 'pos';
  private scannerCloseTimer?: ReturnType<typeof setTimeout>;
  private scannerDetectedTimer?: ReturnType<typeof setTimeout>;
  private cartFeedbackTimer?: ReturnType<typeof setTimeout>;
  private noticeTimer?: ReturnType<typeof setTimeout>;
  private scannerMessageTimer?: ReturnType<typeof setTimeout>;
  private manualLookupMessageTimer?: ReturnType<typeof setTimeout>;
  private sheetDragCloseTimer?: ReturnType<typeof setTimeout>;
  private activePosSheetDrag?: {
    pointerId: number;
    startY: number;
    startedAt: number;
    sheet: HTMLDetailsElement;
    panel: HTMLElement;
  };
  readonly barcodeLookupPending = signal(false);
  private lastScannedBarcode = '';
  private lastBarcodeDetectedAt = 0;

  @ViewChild('scannerVideo') private scannerVideo?: ElementRef<HTMLVideoElement>;
  @ViewChild('saleDetailsDialog') private saleDetailsDialog?: ElementRef<HTMLDialogElement>;
  @ViewChild('checkoutSheet') private checkoutSheet?: ElementRef<HTMLDetailsElement>;
  @ViewChild('posMenuSheet') private posMenuSheet?: ElementRef<HTMLDetailsElement>;
  @ViewChild('posCatalogSheet') private posCatalogSheet?: ElementRef<HTMLDetailsElement>;

  readonly section = signal('dashboard');
  readonly loading = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly posCategoryError = signal('');
  readonly categories = signal<Category[]>([]);
  readonly products = signal<Product[]>([]);
  readonly inventory = signal<InventoryItem[]>([]);
  readonly inventoryMovements = signal<InventoryMovement[]>([]);
  readonly sellers = signal<Seller[]>([]);
  readonly paymentMethods = signal<PaymentMethod[]>([]);
  readonly allPaymentMethods = signal<PaymentMethod[]>([]);
  readonly sales = signal<Sale[]>([]);
  readonly selectedSale = signal<Sale | null>(null);
  readonly selectedSalesPeriod = signal<SalesPeriod>('ALL');
  readonly cart = this.cartFacade.cart;
  readonly todaySales = signal<Sale[]>([]);
  readonly businessConfiguration = signal<BusinessConfiguration | null>(null);
  readonly scannerOpen = signal(false);
  readonly scannerDialogVisible = signal(false);
  readonly scannerClosing = signal(false);
  readonly scannerRunning = signal(false);
  readonly scannerPaused = signal(false);
  readonly scannerMessage = signal('');
  readonly scannerError = signal('');
  readonly scannerDetected = signal(false);
  readonly scannerCameras = signal<MediaDeviceInfo[]>([]);
  readonly selectedCameraId = signal('');
  readonly scannerTorchSupported = signal(false);
  readonly scannerTorchEnabled = signal(false);
  readonly unmatchedBarcode = signal('');
  readonly productRegistrationRequestSubmitting = signal(false);
  readonly productRegistrationRequestSentFor = signal('');
  readonly productRegistrationRequestConfirmation = signal('');
  readonly productRegistrationRequests = signal<ProductRegistrationRequest[]>([]);
  readonly productRegistrationRequestsLoading = signal(false);
  readonly productRegistrationRequestsError = signal('');
  readonly updatingProductRegistrationRequestId = signal<number | null>(null);
  readonly inventoryView = signal<'catalog' | 'movements'>('catalog');
  readonly inventoryAlertsOpen = signal(false);
  readonly inventoryMovementConfirmation = signal(false);
  readonly inventoryMovementSaving = signal(false);
  readonly toastKind = signal<'success' | 'warning'>('success');
  readonly cartFeedback = signal(false);
  readonly cartFeedbackProductId = signal<number | null>(null);
  readonly saleSubmitting = signal(false);
  private pendingNotice = '';
  readonly barcodeKeypadOpen = signal(false);
  readonly productImageError = signal('');
  productImagePreview = '';
  readonly businessDataExpanded = signal(false);
  readonly subscriptionExpanded = signal(false);
  readonly paymentSettingsExpanded = signal(false);
  readonly sellersSettingsExpanded = signal(false);
  readonly categoriesSettingsExpanded = signal(false);
  readonly printerHelpExpanded = signal(false);
  readonly quickSellerPickerOpen = signal(false);
  readonly qrImageError = signal('');
  readonly paymentEditorOpen = signal(false);
  readonly paymentConfirmation = signal<'save' | 'status' | null>(null);
  readonly pendingPaymentMethod = signal<PaymentMethod | null>(null);
  readonly savingPaymentMethod = signal(false);
  readonly changingPaymentMethodState = signal(false);
  readonly savingConfiguration = signal(false);
  readonly savingSeller = signal(false);
  readonly sendingSellerInvitationId = signal<number | null>(null);
  searchTerm = '';
  catalogSearchTerm = '';
  selectedCatalogCategoryId: number | null = null;
  inventorySearchTerm = '';
  movementProductSearch = '';
  selectedInventoryCategoryId: number | null = null;
  manualBarcode = '';
  selectedPosCategoryId: number | null = null;
  readonly manualLookupMessage = signal('');
  settingsForm: BusinessConfiguration = {
    nombre: '',
    identificacionFiscal: '',
    direccion: '',
    telefono: '',
    correo: '',
    moneda: 'PEN',
    simboloMoneda: 'S/',
    mensajePieTicket: '',
    tamanoPapel: '58',
  };

  categoryForm = { nombre: '', descripcion: '' };
  editingCategoryId: number | null = null;
  yapeForm = { imagenQr: '' };
  private currencyPreferenceLoaded = false;
  editingProductId: number | null = null;
  productForm: ProductRequest = {
    codigo: '',
    codigoBarras: '',
    nombre: '',
    descripcion: '',
    imagen: '',
    stockInicial: 0,
    precioCompra: 0,
    precioVenta: 0,
    stockMinimo: 0,
    unidadVenta: 'UNIDAD',
    categoriaId: 0
  };
  movementForm: {
    productoId: number;
    tipo: 'ENTRADA' | 'SALIDA' | 'AJUSTE';
    cantidad: number;
    motivo: string;
  } = { productoId: 0, tipo: 'ENTRADA', cantidad: 1, motivo: '' };
  sellerForm = { nombres: '', apellidos: '', correo: '' };
  paymentMethodForm: { nombre: string; requiereReferencia: boolean; modoReferencia: PaymentReferenceMode; imagenQr: string; activo: boolean } = {
    nombre: '', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', imagenQr: '', activo: true
  };
  editingPaymentMethodId: number | null = null;
  selectedSellerId = 0;
  quickSellerCandidateId = 0;
  selectedPaymentMethodId = 0;
  paymentReference = '';
  cashReceived: number | null = null;
  cardType: 'Débito' | 'Crédito' = 'Débito';
  cardLastFour = '';
  cardOperationNumber = '';
  saleDiscount = 0;

  readonly primaryPaymentOptions = PRIMARY_PAYMENT_OPTIONS;

  ngOnInit(): void {
    this.route.data.subscribe((data) => {
      const section = String(data['section'] ?? 'dashboard');
      if (!['pos', 'inventario', 'productos'].includes(section)) {
        this.stopScanner();
      }
      this.section.set(section);
      this.loadSection();
    });
    this.route.queryParamMap.subscribe((params) => {
      if (this.section() === 'configuracion') {
        this.businessDataExpanded.set(params.get('section') === 'business-data');
      } else if (params.get('section') === 'business-data') {
        this.businessDataExpanded.set(true);
      }
      const barcode = params.get('codigoBarras');
      if (barcode) {
        this.productForm = { ...this.productForm, codigoBarras: barcode };
      }
    });
  }

  loadProductRegistrationRequests(): void {
    if (!this.canManageProducts()) return;
    this.productRegistrationRequestsLoading.set(true);
    this.productRegistrationRequestsError.set('');
    this.data.pendingProductRegistrationRequests().pipe(
      finalize(() => this.productRegistrationRequestsLoading.set(false))
    ).subscribe({
      next: (requests) => this.productRegistrationRequests.set(requests),
      error: (error: unknown) => {
        const body = error instanceof HttpErrorResponse
          ? error.error as { message?: string } | null
          : null;
        this.productRegistrationRequestsError.set(
          body?.message ?? 'No se pudieron cargar las solicitudes de productos.'
        );
      }
    });
  }

  ngOnDestroy(): void {
    this.stopScanner(false);
    if (this.scannerCloseTimer) clearTimeout(this.scannerCloseTimer);
    if (this.scannerDetectedTimer) clearTimeout(this.scannerDetectedTimer);
    if (this.cartFeedbackTimer) clearTimeout(this.cartFeedbackTimer);
    if (this.noticeTimer) clearTimeout(this.noticeTimer);
    if (this.scannerMessageTimer) clearTimeout(this.scannerMessageTimer);
    if (this.manualLookupMessageTimer) clearTimeout(this.manualLookupMessageTimer);
    if (this.sheetDragCloseTimer) clearTimeout(this.sheetDragCloseTimer);
    this.scannerCloseTimer = undefined;
    this.scannerDetectedTimer = undefined;
    this.cartFeedbackTimer = undefined;
    this.noticeTimer = undefined;
    this.scannerMessageTimer = undefined;
    this.manualLookupMessageTimer = undefined;
    this.sheetDragCloseTimer = undefined;
    this.activePosSheetDrag = undefined;
  }

  startPosSheetDrag(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0) return;
    const heading = event.currentTarget as HTMLElement;
    const sheet = heading.closest<HTMLDetailsElement>('.pos-menu-sheet, .pos-catalog-sheet');
    const panel = heading.closest<HTMLElement>('.pos-sheet-panel');
    if (!sheet?.open || !panel) return;

    if (this.sheetDragCloseTimer) clearTimeout(this.sheetDragCloseTimer);
    this.sheetDragCloseTimer = undefined;
    this.activePosSheetDrag = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startedAt: performance.now(),
      sheet,
      panel
    };
    sheet.setAttribute('data-dragging', 'true');
    panel.style.transition = 'none';
    try {
      heading.setPointerCapture(event.pointerId);
    } catch {
      this.activePosSheetDrag = undefined;
      sheet.removeAttribute('data-dragging');
      panel.style.removeProperty('transition');
    }
  }

  movePosSheetDrag(event: PointerEvent): void {
    const drag = this.activePosSheetDrag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const distance = Math.max(0, event.clientY - drag.startY);
    drag.panel.style.transform = `translate3d(0, ${distance}px, 0)`;
    if (event.cancelable) event.preventDefault();
  }

  endPosSheetDrag(event: PointerEvent, canceled = false): void {
    const drag = this.activePosSheetDrag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    this.activePosSheetDrag = undefined;
    drag.sheet.removeAttribute('data-dragging');

    const distance = Math.max(0, event.clientY - drag.startY);
    const elapsed = Math.max(1, performance.now() - drag.startedAt);
    const velocity = distance / elapsed;
    const dismiss = !canceled && (distance >= 104 || (distance >= 48 && velocity >= 0.65));
    const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reducedMotion ? 120 : 240;
    drag.panel.style.transition = reducedMotion
      ? 'transform 120ms ease-out, opacity 120ms ease-out'
      : 'transform 240ms cubic-bezier(.32, .72, 0, 1), opacity 180ms ease-out';

    requestAnimationFrame(() => {
      drag.panel.style.transform = dismiss ? 'translate3d(0, 100%, 0)' : 'translate3d(0, 0, 0)';
      drag.panel.style.opacity = dismiss ? '0' : '1';
    });

    if (this.sheetDragCloseTimer) clearTimeout(this.sheetDragCloseTimer);
    this.sheetDragCloseTimer = setTimeout(() => {
      if (dismiss) {
        drag.sheet.open = false;
        requestAnimationFrame(() => drag.sheet.querySelector('summary')?.focus({ preventScroll: true }));
      }
      drag.panel.style.removeProperty('transform');
      drag.panel.style.removeProperty('opacity');
      drag.panel.style.removeProperty('transition');
      this.sheetDragCloseTimer = undefined;
    }, dismiss ? duration : reducedMotion ? 120 : 220);
  }

  closeMenuSheet(): void { this.closePosSheet(this.posMenuSheet?.nativeElement); }

  closeCatalogSheet(): void { this.closePosSheet(this.posCatalogSheet?.nativeElement); }

  private closePosSheet(sheet: HTMLDetailsElement | undefined): void {
    if (!sheet?.open) return;
    if (this.sheetDragCloseTimer) clearTimeout(this.sheetDragCloseTimer);
    this.sheetDragCloseTimer = undefined;
    this.activePosSheetDrag = undefined;
    sheet.removeAttribute('data-dragging');
    const panel = sheet.querySelector<HTMLElement>('.pos-sheet-panel');
    panel?.style.removeProperty('transform');
    panel?.style.removeProperty('opacity');
    panel?.style.removeProperty('transition');
    sheet.open = false;
    requestAnimationFrame(() => sheet.querySelector('summary')?.focus({ preventScroll: true }));
  }

  @HostListener('document:keydown.escape', ['$event'])
  closeMenuSheetOnEscape(event: Event): void {
    const sheet = this.posCatalogSheet?.nativeElement.open
      ? this.posCatalogSheet.nativeElement
      : this.posMenuSheet?.nativeElement;
    if (!sheet?.open) return;
    event.preventDefault();
    this.closePosSheet(sheet);
  }

  get filteredProducts(): Product[] {
    return this.business.filterProducts(this.products(), this.searchTerm, this.selectedPosCategoryId);
  }

  get filteredCatalogProducts(): Product[] {
    return this.business.filterProducts(this.products(), this.catalogSearchTerm, this.selectedCatalogCategoryId);
  }

  get hasCatalogFilters(): boolean {
    return Boolean(this.catalogSearchTerm.trim()) || this.selectedCatalogCategoryId !== null;
  }

  clearCatalogFilters(): void {
    this.catalogSearchTerm = '';
    this.selectedCatalogCategoryId = null;
  }

  get filteredInventory(): InventoryItem[] {
    return this.business.filterInventory(
      this.inventory(), this.products(), this.categories(), this.inventorySearchTerm, this.selectedInventoryCategoryId
    );
  }

  get movementProducts(): Product[] {
    const term = this.movementProductSearch.trim().toLocaleLowerCase('es');
    return this.products().filter((product) => !term ||
      product.nombre.toLocaleLowerCase('es').includes(term) ||
      product.codigo.toLocaleLowerCase('es').includes(term));
  }

  get movementProductOptions(): OptionPickerItem[] {
    return this.movementProducts.map((product) => ({ value: product.id, label: `${product.codigo} · ${product.nombre}` }));
  }

  get categoryOptions(): OptionPickerItem[] {
    return this.categories().map((category) => ({ value: category.id, label: this.normalizeCategoryName(category.nombre) }));
  }

  get cameraOptions(): OptionPickerItem[] {
    return this.scannerCameras().map((camera, index) => ({
      value: camera.deviceId,
      label: this.cameraDisplayName(camera.label, index)
    }));
  }

  private cameraDisplayName(label: string, index: number): string {
    const normalized = label.toLocaleLowerCase('en');
    if (/back|rear|environment|trasera|posterior/.test(normalized)) return 'Cámara trasera';
    if (/front|user|frontal|delantera/.test(normalized)) return 'Cámara frontal';
    return `Cámara ${index + 1}`;
  }

  get sellerOptions(): OptionPickerItem[] {
    return this.sellers().map((seller) => ({ value: seller.id, label: `${seller.nombres} ${seller.apellidos}`.trim() }));
  }

  get activeSellerOptions(): OptionPickerItem[] {
    return this.activeSellers.map((seller) => ({ value: seller.id, label: `${seller.nombres} ${seller.apellidos}`.trim() }));
  }

  get quickSellerOptions(): OptionPickerItem[] {
    return this.activeSellers.map((seller) => ({
      value: seller.id,
      label: `${seller.nombres} ${seller.apellidos}`.trim(),
      description: seller.correo
    }));
  }

  get additionalPaymentOptions(): OptionPickerItem[] {
    return [
      { value: null, label: 'Elegir otro método…' },
      ...this.additionalPaymentMethods.map((method) => ({ value: method.id, label: method.nombre }))
    ];
  }

  get referenceModeOptions(): OptionPickerItem[] {
    return [
      { value: 'NO_REQUERIDA', label: 'No requerida' },
      { value: 'OPCIONAL', label: 'Opcional' },
      { value: 'OBLIGATORIA', label: 'Obligatoria' }
    ];
  }

  readonly paperSizeOptions: OptionPickerItem[] = [
    { value: '58', label: '58 mm' }, { value: '80', label: '80 mm' }
  ];

  get selectedMovementProduct(): Product | undefined {
    return this.products().find((product) => product.id === this.movementForm.productoId);
  }

  get movementStockBefore(): number {
    return Number(this.inventory().find((item) => item.productoId === this.movementForm.productoId)?.stockActual ?? 0);
  }

  get movementStockAfter(): number {
    const quantity = Number(this.movementForm.cantidad) || 0;
    if (this.movementForm.tipo === 'AJUSTE') return quantity;
    return this.movementForm.tipo === 'ENTRADA'
      ? this.movementStockBefore + quantity
      : this.movementStockBefore - quantity;
  }

  changeMovementQuantity(delta: number): void {
    const current = Number(this.movementForm.cantidad) || 0;
    const minimum = this.movementForm.tipo === 'AJUSTE' ? 0 : 0.001;
    this.movementForm = { ...this.movementForm, cantidad: Math.max(minimum, Math.round((current + delta) * 1000) / 1000) };
  }

  get hasInventoryFilters(): boolean {
    return Boolean(this.inventorySearchTerm.trim()) || this.selectedInventoryCategoryId !== null;
  }

  clearInventoryFilters(): void {
    this.inventorySearchTerm = '';
    this.selectedInventoryCategoryId = null;
  }

  get inventoryCategories(): Array<Pick<Category, 'id' | 'nombre'>> {
    return this.business.inventoryCategories(this.categories(), this.products());
  }

  get posCategories(): Category[] {
    return this.business.activeCategories(this.categories());
  }

  normalizeCategoryName(value: string | null | undefined): string {
    return this.business.normalizeCategoryName(value);
  }

  private categoryNormalizationKey(value: string | null | undefined): string {
    return this.business.categoryNormalizationKey(value);
  }

  get activeSellers(): Seller[] {
    return this.sellers().filter((seller) => seller.activo);
  }

  get pointOfSaleSellerName(): string {
    const seller = this.sellers().find((candidate) => candidate.id === this.selectedSellerId);
    return seller ? `${seller.nombres} ${seller.apellidos}`.trim() : 'Vendedor';
  }

  logoutFromPointOfSale(): void {
    this.stopScanner();
    this.auth.logout();
  }

  get currencyCode(): string {
    return this.settingsForm.moneda || 'PEN';
  }

  get currencySymbol(): string {
    return this.settingsForm.simboloMoneda?.trim() || 'S/';
  }

  selectPosCategory(categoryId: number | null): void {
    this.selectedPosCategoryId = categoryId;
  }

  get cartSubtotal(): number {
    return this.cartFacade.subtotal();
  }

  get cartTotal(): number {
    return this.cartFacade.total(this.saleDiscount);
  }

  get cartIgv(): number {
    return this.cartFacade.tax(this.saleDiscount);
  }

  get cartItemCount(): number {
    return this.cartFacade.itemCount();
  }

  get additionalPaymentMethods(): PaymentMethod[] {
    return this.paymentMethods().filter((method) => !PRIMARY_PAYMENT_OPTIONS.some(
      (option) => option.name.toLocaleLowerCase('es') === method.nombre.trim().toLocaleLowerCase('es')
    ));
  }

  get selectedAdditionalPaymentId(): number | null {
    return this.additionalPaymentMethods.some((method) => method.id === this.selectedPaymentMethodId)
      ? this.selectedPaymentMethodId
      : null;
  }

  get selectedPrimaryPaymentName(): PrimaryPaymentName | null {
    return PRIMARY_PAYMENT_OPTIONS.find(
      (option) => this.primaryPaymentMethod(option.name)?.id === this.selectedPaymentMethodId
    )?.name ?? null;
  }

  get isCashPayment(): boolean {
    return this.selectedPrimaryPaymentName === 'Efectivo';
  }

  get isCardPayment(): boolean {
    return this.selectedPrimaryPaymentName === 'Tarjeta';
  }

  get isQrPayment(): boolean {
    return this.selectedPrimaryPaymentName === 'Yape' || this.selectedPrimaryPaymentName === 'Plin';
  }

  get cashChange(): number {
    return Math.max(0, Number(((this.cashReceived ?? 0) - this.cartTotal).toFixed(2)));
  }

  get cashPaymentValid(): boolean {
    return typeof this.cashReceived === 'number'
      && Number.isFinite(this.cashReceived)
      && this.cashReceived >= this.cartTotal;
  }

  get canCompleteSale(): boolean {
    return !this.saleSubmitting() && Boolean(this.saleCheckoutValidation.request);
  }

  private get saleCheckoutValidation() {
    return this.business.validateAndBuildSale({
      cart: this.cart(),
      sellers: this.sellers(),
      selectedSellerId: this.selectedSellerId,
      paymentMethods: this.paymentMethods(),
      selectedPaymentMethodId: this.selectedPaymentMethodId,
      discount: this.saleDiscount,
      cashReceived: this.cashReceived,
      cardLastFour: this.cardLastFour,
      cardType: this.cardType,
      cardOperationNumber: this.cardOperationNumber,
      paymentReference: this.paymentReference
    });
  }

  get lowStockCount(): number {
    return this.inventory().filter((item) => item.stockBajo).length;
  }

  get outOfStockItems(): InventoryItem[] {
    return this.inventory()
      .filter((item) => item.stockActual <= 0)
      .sort((a, b) => a.producto.localeCompare(b.producto, 'es'));
  }

  get lowStockItems(): InventoryItem[] {
    return this.inventory()
      .filter((item) => item.stockActual > 0 && item.stockBajo)
      .sort((a, b) => a.stockActual - b.stockActual || a.producto.localeCompare(b.producto, 'es'));
  }

  get inventoryAlertsCount(): number {
    return this.outOfStockItems.length + this.lowStockItems.length;
  }

  toggleInventoryAlerts(): void {
    this.inventoryAlertsOpen.update((open) => !open);
  }

  openInventoryMovements(): void {
    this.inventoryView.set('movements');
    this.inventoryAlertsOpen.set(false);
    void this.router.navigate(['/inventario']);
  }

  productForInventory(productId: number): Product | undefined {
    return this.products().find((product) => product.id === productId);
  }

  productImage(productId: number): string | null {
    return this.productForInventory(productId)?.imagen ?? null;
  }

  get dailyTotal(): number {
    return this.completedTodaySales.reduce((sum, sale) => sum + sale.total, 0);
  }

  get dailyProfit(): number {
    return this.completedTodaySales.reduce((sum, sale) => sum + (sale.ganancia ?? 0), 0);
  }

  get completedTodaySalesCount(): number {
    return this.completedTodaySales.length;
  }

  private get completedTodaySales(): Sale[] {
    return this.todaySales().filter((sale) => this.isCompleted(sale));
  }

  get completedSalesTotal(): number {
    return this.sales().filter((sale) => this.isCompleted(sale))
      .reduce((sum, sale) => sum + sale.total, 0);
  }

  get filteredSales(): Sale[] {
    return this.business.filterSales(this.sales(), this.selectedSalesPeriod());
  }

  get filteredCompletedSalesCount(): number {
    return this.filteredSales.filter((sale) => this.isCompleted(sale)).length;
  }

  get filteredSalesRevenue(): number {
    return this.filteredSales.filter((sale) => this.isCompleted(sale))
      .reduce((sum, sale) => sum + sale.total, 0);
  }

  get filteredSalesProfit(): number {
    return this.filteredSales.filter((sale) => this.isCompleted(sale))
      .reduce((sum, sale) => sum + (sale.ganancia ?? 0), 0);
  }

  selectSalesPeriod(period: SalesPeriod): void {
    this.selectedSalesPeriod.set(period);
  }

  selectPaymentMethod(methodId: number): void {
    if (!this.paymentMethods().some((method) => method.id === methodId)) return;
    this.selectedPaymentMethodId = methodId;
    this.resetPaymentDetails();
  }

  primaryPaymentMethod(name: PrimaryPaymentName): PaymentMethod | undefined {
    const normalizedName = name.toLocaleLowerCase('es');
    return this.paymentMethods().find((method) =>
      method.nombre.trim().toLocaleLowerCase('es') === normalizedName
    );
  }

  selectPrimaryPayment(name: PrimaryPaymentName): void {
    const method = this.primaryPaymentMethod(name);
    if (!method) return;
    this.selectPaymentMethod(method.id);
  }

  closeCheckout(): void {
    if (this.checkoutSheet) this.checkoutSheet.nativeElement.open = false;
  }

  clearCart(): void {
    this.cartFacade.clear();
    this.saleDiscount = 0;
    this.resetPaymentDetails();
  }

  private resetPaymentDetails(): void {
    this.paymentReference = '';
    this.cashReceived = null;
    this.cardType = 'Débito';
    this.cardLastFour = '';
    this.cardOperationNumber = '';
  }

  openSaleDetails(sale: Sale): void {
    this.selectedSale.set(sale);
    const dialog = this.saleDetailsDialog?.nativeElement;
    if (dialog && !dialog.open) dialog.showModal();
  }

  closeSaleDetails(): void {
    const dialog = this.saleDetailsDialog?.nativeElement;
    if (dialog?.open) dialog.close();
    this.selectedSale.set(null);
  }

  onSaleDetailsClosed(): void {
    this.selectedSale.set(null);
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

  paymentReferenceMode(): PaymentReferenceMode {
    const method = this.paymentMethods().find((item) => item.id === this.selectedPaymentMethodId);
    return method?.modoReferencia ?? (method?.requiereReferencia ? 'OBLIGATORIA' : 'NO_REQUERIDA');
  }

  requiresPaymentReference(): boolean {
    return this.paymentReferenceMode() === 'OBLIGATORIA';
  }

  showsPaymentReference(): boolean {
    return this.paymentReferenceMode() !== 'NO_REQUERIDA';
  }

  paymentMethodTone(name: string): string {
    const normalized = name.trim().toLocaleLowerCase('es');
    if (normalized === 'efectivo') return 'cash';
    if (normalized === 'yape') return 'yape';
    if (normalized === 'plin') return 'plin';
    if (normalized === 'tarjeta') return 'card';
    return 'other';
  }

  paymentMethodIcon(name: string): string {
    const normalized = name.trim().toLocaleLowerCase('es');
    if (normalized === 'efectivo') return 'S/';
    if (normalized === 'yape') return 'Y';
    if (normalized === 'plin') return 'P';
    if (normalized === 'tarjeta') return '▣';
    return '↗';
  }

  get selectedPaymentMethodQrImage(): string | null {
    return this.paymentMethods().find((method) => method.id === this.selectedPaymentMethodId)?.imagenQr ?? null;
  }

  get selectedPaymentMethodName(): string {
    return this.paymentMethods().find((method) => method.id === this.selectedPaymentMethodId)?.nombre ?? '';
  }

  get homePath(): string {
    return this.auth.hasRole('ADMIN') ? '/dashboard' : '/pos';
  }

  get homeLabel(): string {
    return this.auth.hasRole('ADMIN') ? 'Volver al panel de administración' : 'Volver al punto de venta';
  }

  get canCreateSale(): boolean {
    return this.auth.hasRole('VENDEDOR') && !this.auth.hasRole('ADMIN');
  }

  get yapeMethod(): PaymentMethod | undefined {
    return this.allPaymentMethods().find((method) => method.nombre.trim().toLocaleLowerCase('es') === 'yape');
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

  canManageSellers(): boolean {
    return this.auth.hasRole('ADMIN');
  }

  canCancelSales(): boolean {
    return this.auth.hasRole('ADMIN');
  }

  clearNotice(): void {
    this.setNotice('');
  }

  dismissUnmatchedBarcode(): void {
    this.unmatchedBarcode.set('');
  }

  requestProductRegistration(): void {
    const codigoBarras = this.unmatchedBarcode();
    if (!codigoBarras || this.productRegistrationRequestSubmitting()
      || this.productRegistrationRequestSentFor() === codigoBarras) {
      return;
    }

    this.productRegistrationRequestSubmitting.set(true);
    this.data.requestProductRegistration(codigoBarras).pipe(
      finalize(() => this.productRegistrationRequestSubmitting.set(false))
    ).subscribe({
      next: (result) => {
        this.productRegistrationRequestSentFor.set(codigoBarras);
        this.productRegistrationRequestConfirmation.set(result.yaExistia
          ? 'Ya hay una solicitud pendiente para este código.'
          : 'Solicitud enviada al administrador.');
        this.toastKind.set('success');
        this.setNotice(result.yaExistia
          ? 'Ya había una solicitud pendiente para ese código.'
          : 'Solicitud enviada al administrador.');
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  requestProductRegistrationByName(): void {
    const nombreSugerido = this.searchTerm.trim();
    const requestKey = `name:${nombreSugerido.toLocaleLowerCase('es')}`;
    if (!nombreSugerido || this.productRegistrationRequestSubmitting()
      || this.productRegistrationRequestSentFor() === requestKey) {
      return;
    }
    this.productRegistrationRequestSubmitting.set(true);
    this.data.requestProductRegistrationByName(nombreSugerido).pipe(
      finalize(() => this.productRegistrationRequestSubmitting.set(false))
    ).subscribe({
      next: (result) => {
        this.productRegistrationRequestSentFor.set(requestKey);
        this.productRegistrationRequestConfirmation.set(result.yaExistia
          ? 'Ya hay una solicitud pendiente para este producto.'
          : 'Solicitud enviada al administrador.');
        this.toastKind.set('success');
        this.setNotice(result.yaExistia
          ? 'Ya había una solicitud pendiente para ese producto.'
          : 'Solicitud enviada al administrador.');
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  changeProductRegistrationRequestStatus(
    request: ProductRegistrationRequest,
    estado: ProductRegistrationRequestState
  ): void {
    if (request.id === undefined || this.updatingProductRegistrationRequestId() !== null) return;
    this.updatingProductRegistrationRequestId.set(request.id);
    this.data.updateProductRegistrationRequest(request.id, estado).pipe(
      finalize(() => this.updatingProductRegistrationRequestId.set(null))
    ).subscribe({
      next: () => {
        this.setNotice(estado === 'ATENDIDA' ? 'Solicitud marcada como atendida.' : 'Solicitud rechazada.');
        this.loadProductRegistrationRequests();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  useProductRequestDetails(request: ProductRegistrationRequest): void {
    if (!request.codigoBarras && !request.nombreSugerido) return;
    this.productForm = {
      ...this.productForm,
      codigoBarras: request.codigoBarras ?? '',
      nombre: request.nombreSugerido ?? this.productForm.nombre
    };
    this.setNotice(request.codigoBarras
      ? 'Código cargado en el formulario de producto.'
      : 'Nombre cargado en el formulario de producto.');
  }

  private setNotice(message: string): void {
    if (this.noticeTimer) clearTimeout(this.noticeTimer);
    this.noticeTimer = undefined;
    this.notice.set(message);
    if (!message) return;

    this.noticeTimer = setTimeout(() => {
      this.notice.set('');
      this.noticeTimer = undefined;
    }, TRANSIENT_MESSAGE_DURATION_MS);
  }

  private setScannerMessage(message: string, autoDismiss = false): void {
    if (this.scannerMessageTimer) clearTimeout(this.scannerMessageTimer);
    this.scannerMessageTimer = undefined;
    this.scannerMessage.set(message);
    if (!message || !autoDismiss) return;

    this.scannerMessageTimer = setTimeout(() => {
      this.scannerMessage.set('');
      this.scannerMessageTimer = undefined;
    }, TRANSIENT_MESSAGE_DURATION_MS);
  }

  private setManualLookupMessage(message: string, autoDismiss = false): void {
    if (this.manualLookupMessageTimer) clearTimeout(this.manualLookupMessageTimer);
    this.manualLookupMessageTimer = undefined;
    this.manualLookupMessage.set(message);
    if (!message || !autoDismiss) return;

    this.manualLookupMessageTimer = setTimeout(() => {
      this.manualLookupMessage.set('');
      this.manualLookupMessageTimer = undefined;
    }, TRANSIENT_MESSAGE_DURATION_MS);
  }

  private loadSection(): void {
    this.error.set('');
    if (this.pendingNotice) {
      this.setNotice(this.pendingNotice);
      this.pendingNotice = '';
    } else {
      this.setNotice('');
    }
    if (['pos', 'ventas'].includes(this.section())) this.loadCurrencyPreference();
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
      case 'vendedores':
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
    this.data.dashboard().subscribe({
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
    if (this.section() === 'productos') this.loadProductRegistrationRequests();
    this.data.catalog().subscribe({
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
    this.data.inventory().subscribe({
      next: ({ inventory, products, movements, categories }) => {
        this.inventory.set(inventory);
        this.products.set(products);
        this.inventoryMovements.set(movements);
        this.categories.set(categories);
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
    this.data.pointOfSale().subscribe({
      next: ({ products, inventory, sellers: availableSellers, paymentMethods, configuration, categories }) => {
        this.products.set(products.filter((product) => product.activo));
        this.inventory.set(inventory);
        this.categories.set(categories);
        this.posCategoryError.set(this.data.categoryLoadFailed()
          ? 'No se pudieron cargar las categorías. Puedes seguir usando el catálogo sin filtros por categoría.'
          : '');
        this.sellers.set(availableSellers);
        this.paymentMethods.set(paymentMethods);
        this.applyBusinessConfiguration(configuration);
        if (!availableSellers.some((seller) => seller.id === this.selectedSellerId)) {
          this.selectedSellerId = availableSellers[0]?.id ?? 0;
        }
        if (!paymentMethods.some((method) => method.id === this.selectedPaymentMethodId)) {
          this.selectedPaymentMethodId = paymentMethods.find((method) =>
            method.nombre.trim().toLocaleLowerCase('es') === 'efectivo'
          )?.id ?? paymentMethods[0]?.id ?? 0;
          this.resetPaymentDetails();
        }
        this.loading.set(false);
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  private loadSales(): void {
    this.loading.set(true);
    this.data.sales().subscribe({
      next: ({ sales, configuration }) => {
        this.sales.set(sales);
        this.applyBusinessConfiguration(configuration);
        this.loading.set(false);
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  private loadSellers(): void {
    this.loading.set(true);
    this.data.sellersList().subscribe({
      next: (sellers) => {
        this.sellers.set(sellers);
        this.loading.set(false);
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  private loadPaymentMethodsAdmin(): void {
    this.loading.set(true);
    this.data.paymentMethodsAdmin().subscribe({
      next: (methods) => {
        this.allPaymentMethods.set(methods);
        this.loading.set(false);
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  private loadConfiguration(): void {
    this.loading.set(true);
    this.data.configuration().subscribe({
      next: ({ configuration, categories, methods, sellers }) => {
        this.applyBusinessConfiguration(configuration);
        this.allPaymentMethods.set(methods);
        this.paymentMethods.set(methods.filter((method) => method.activo));
        this.sellers.set(sellers);
        if (!this.activeSellers.some((seller) => seller.id === this.selectedSellerId)) {
          this.selectedSellerId = this.activeSellers[0]?.id ?? 0;
        }
        this.yapeForm = { imagenQr: this.yapeMethod?.imagenQr ?? '' };
        this.ensureBaseCategories(categories);
        if (!configuration) {
          this.setNotice('Configura los datos del negocio y guárdalos para usar en los comprobantes.');
        }
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  private ensureBaseCategories(categories: Category[]): void {
    this.data.createMissingBaseCategories(
      categories,
      BASE_CATEGORIES,
      (name) => this.categoryNormalizationKey(name)
    ).subscribe({
      next: (updatedCategories) => {
        this.categories.set(updatedCategories);
        this.loading.set(false);
        if (updatedCategories.length > categories.length) {
          this.setNotice('Se agregaron las categorías base que faltaban.');
        }
      },
      error: (error: unknown) => {
        this.categories.set(categories);
        this.fail(error);
      }
    });
  }
  private loadCurrencyPreference(): void {
    if (this.currencyPreferenceLoaded) return;
    this.data.currencyPreference().subscribe((configuration) => {
      this.applyBusinessConfiguration(configuration);
    });
  }

  private applyBusinessConfiguration(configuration: BusinessConfiguration | null): void {
    if (!configuration) return;
    this.businessConfiguration.set(configuration);
    this.settingsForm = {
      ...this.settingsForm,
      ...configuration,
      moneda: configuration.moneda || 'PEN',
      simboloMoneda: configuration.simboloMoneda || 'S/',
      mensajePieTicket: configuration.mensajePieTicket || '',
      tamanoPapel: configuration.tamanoPapel || '58'
    };
    this.currencyPreferenceLoaded = true;
  }

  createCategory(): void {
    const request = this.data.saveCategory(this.editingCategoryId, this.categoryForm);
    request.subscribe({
      next: () => {
        this.categoryForm = { nombre: '', descripcion: '' };
        this.editingCategoryId = null;
        this.setNotice('Categoría guardada.');
        if (this.section() === 'configuracion') this.loadSettingsCategories();
        else this.loadCatalog();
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
    if (category.activo && !window.confirm(`¿Eliminar la categoría "${category.nombre}"? Se desactivará y se conservarán el historial y los productos asociados.`)) return;
    this.data.setCategoryActive(category.id, active).subscribe({
      next: () => {
        this.setNotice(active ? 'Categoría activada.' : 'Categoría desactivada. Se conserva el historial y los productos asociados.');
        if (this.section() === 'configuracion') this.loadSettingsCategories();
        else this.loadCatalog();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  private loadSettingsCategories(): void {
    this.data.categoriesList().subscribe({
      next: (categories) => this.categories.set(categories),
      error: (error: unknown) => this.fail(error)
    });
  }

  createProduct(): void {
    if (this.productForm.imagen && !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(this.productForm.imagen)) {
      this.productImageError.set('Selecciona una imagen PNG, JPEG o WebP válida.');
      return;
    }
    const request = this.data.saveProduct(this.editingProductId, this.productForm);
    request.subscribe({
      next: () => {
        const categoryId = this.productForm.categoriaId;
        this.productForm = {
          codigo: '', codigoBarras: '', nombre: '', descripcion: '',
          imagen: '', stockInicial: 0,
          precioCompra: 0, precioVenta: 0, stockMinimo: 0,
          unidadVenta: 'UNIDAD',
          categoriaId: categoryId
        };
        this.editingProductId = null;
        this.productImagePreview = '';
        this.productImageError.set('');
        this.pendingNotice = 'Producto guardado.';
        this.setNotice(this.pendingNotice);
        this.toastKind.set('success');
        void this.router.navigate(['/inventario']);
        this.loadInventory();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  editProduct(product: Product): void {
    this.editingProductId = product.id;
    this.productForm = {
      codigo: product.codigo ?? '',
      codigoBarras: product.codigoBarras ?? '',
      nombre: product.nombre,
      descripcion: product.descripcion ?? '',
      imagen: product.imagen ?? '',
      stockInicial: 0,
      precioCompra: product.precioCompra,
      precioVenta: product.precioVenta,
      stockMinimo: product.stockMinimo,
      unidadVenta: product.unidadVenta,
      categoriaId: product.categoriaId
    };
  }

  toggleProduct(product: Product): void {
    const active = !product.activo;
    if (product.activo && !window.confirm(`¿Desactivar el producto "${product.nombre}"?`)) return;
    this.data.setProductActive(product.id, active).subscribe({
      next: () => {
        this.setNotice(active ? 'Producto activado.' : 'Producto desactivado.');
        this.loadCatalog();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  cancelProductEdit(): void {
    this.editingProductId = null;
    this.productForm = {
      codigo: '', codigoBarras: '', nombre: '', descripcion: '',
      imagen: '', stockInicial: 0,
      precioCompra: 0, precioVenta: 0, stockMinimo: 0,
      unidadVenta: 'UNIDAD',
      categoriaId: this.categories()[0]?.id ?? 0
    };
    this.productImagePreview = '';
    this.productImageError.set('');
  }

  onProductImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.productImageError.set('');
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      this.productImageError.set('Formato no permitido. Usa PNG, JPEG o WebP.');
      input.value = '';
      return;
    }
    if (file.size > 512 * 1024) {
      this.productImageError.set('La imagen supera el límite de 512 KiB.');
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result ?? '');
      this.productImagePreview = value;
      this.productForm.imagen = value;
      this.productForm = { ...this.productForm };
    };
    reader.readAsDataURL(file);
  }

  openBarcodeKeypad(): void {
    this.barcodeKeypadOpen.set(true);
  }

  closeBarcodeKeypad(): void {
    this.barcodeKeypadOpen.set(false);
  }

  appendBarcodeDigit(digit: string): void {
    this.productForm = {
      ...this.productForm,
      codigoBarras: `${this.productForm.codigoBarras ?? ''}${digit}`.slice(0, 100)
    };
  }

  deleteBarcodeDigit(): void {
    this.productForm = {
      ...this.productForm,
      codigoBarras: (this.productForm.codigoBarras ?? '').slice(0, -1)
    };
  }

  registerMovement(): void {
    const quantity = Number(this.movementForm.cantidad);
    if (!this.selectedMovementProduct || !this.movementForm.motivo.trim() ||
        !Number.isFinite(quantity) || quantity < 0 ||
        (this.movementForm.tipo !== 'AJUSTE' && quantity === 0) ||
        this.movementStockAfter < 0) return;
    this.inventoryMovementConfirmation.set(true);
  }

  cancelInventoryMovement(): void {
    if (!this.inventoryMovementSaving()) this.inventoryMovementConfirmation.set(false);
  }

  confirmInventoryMovement(): void {
    if (this.inventoryMovementSaving() || !this.inventoryMovementConfirmation()) return;
    this.inventoryMovementSaving.set(true);
    this.data.moveInventory({ ...this.movementForm, motivo: this.movementForm.motivo.trim() }).subscribe({
      next: () => {
        this.inventoryMovementConfirmation.set(false);
        this.movementForm = { ...this.movementForm, cantidad: 1, motivo: '' };
        this.setNotice('Stock actualizado con éxito.');
        this.loadInventory();
      },
      error: (error: unknown) => {
        this.inventoryMovementSaving.set(false);
        this.fail(error);
      },
      complete: () => this.inventoryMovementSaving.set(false)
    });
  }

  createSeller(): void {
    if (this.savingSeller()) return;
    this.savingSeller.set(true);
    this.data.createSeller(this.sellerForm).subscribe({
      next: () => {
        this.sellerForm = { nombres: '', apellidos: '', correo: '' };
        this.setNotice('Cuenta creada. Se envió una invitación al correo del vendedor para verificar su cuenta y crear su contraseña.');
        this.loadSellers();
      },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 409) {
          this.error.set('Ese correo ya tiene una cuenta o un registro de vendedor. Revisa Keycloak y la lista de vendedores antes de volver a intentarlo.');
        } else {
          this.fail(error);
        }
        this.savingSeller.set(false);
      },
      complete: () => this.savingSeller.set(false)
    });
  }

  sendSellerInvitation(seller: Seller): void {
    if (this.sendingSellerInvitationId() !== null || seller.identidadKeycloak || !seller.activo) return;
    this.sendingSellerInvitationId.set(seller.id);
    this.data.sendSellerInvitation(seller.id).subscribe({
      next: () => {
        this.setNotice(`Se envió una invitación a ${seller.nombres} ${seller.apellidos}.`);
        this.loadSellers();
      },
      error: (error: unknown) => {
        this.sendingSellerInvitationId.set(null);
        this.fail(error);
      },
      complete: () => this.sendingSellerInvitationId.set(null)
    });
  }

  toggleSeller(seller: Seller): void {
    this.data.setSellerActive(seller.id, !seller.activo).subscribe({
      next: () => {
        this.setNotice(seller.activo ? 'Vendedor desactivado.' : 'Vendedor activado.');
        this.loadSellers();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  openQuickSellerPicker(): void {
    this.quickSellerCandidateId = this.activeSellers.some((seller) => seller.id === this.selectedSellerId)
      ? this.selectedSellerId
      : this.activeSellers[0]?.id ?? 0;
    this.quickSellerPickerOpen.set(true);
  }

  selectQuickSeller(sellerId: number): void {
    const seller = this.activeSellers.find((candidate) => candidate.id === sellerId);
    if (!seller) return;
    this.selectedSellerId = seller.id;
    this.quickSellerPickerOpen.set(false);
    this.setNotice(`${seller.nombres} ${seller.apellidos} quedó seleccionado para la venta actual.`);
  }

  openNewPaymentMethod(): void {
    this.editingPaymentMethodId = null;
    this.paymentMethodForm = {
      nombre: '', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', imagenQr: '', activo: true
    };
    this.qrImageError.set('');
    this.paymentEditorOpen.set(true);
  }

  editPaymentMethod(method: PaymentMethod): void {
    this.editingPaymentMethodId = method.id;
    const mode = method.modoReferencia ?? (method.requiereReferencia ? 'OBLIGATORIA' : 'NO_REQUERIDA');
    this.paymentMethodForm = {
      nombre: method.nombre,
      requiereReferencia: mode === 'OBLIGATORIA',
      modoReferencia: mode,
      imagenQr: method.imagenQr ?? '',
      activo: method.activo
    };
    this.qrImageError.set('');
    this.paymentEditorOpen.set(true);
  }

  savePaymentMethod(): void {
    if (this.savingPaymentMethod() || this.qrImageError() || !this.paymentMethodForm.nombre.trim()) return;
    this.paymentMethodForm = {
      ...this.paymentMethodForm,
      requiereReferencia: this.paymentMethodForm.modoReferencia === 'OBLIGATORIA'
    };
    this.paymentConfirmation.set('save');
  }

  confirmPaymentAction(): void {
    const action = this.paymentConfirmation();
    this.paymentConfirmation.set(null);
    if (action === 'save') this.persistPaymentMethod();
    else if (action === 'status') this.persistPaymentMethodState();
  }

  cancelPaymentConfirmation(): void {
    this.paymentConfirmation.set(null);
    this.pendingPaymentMethod.set(null);
  }

  private persistPaymentMethod(): void {
    if (this.savingPaymentMethod()) return;
    const wasCreating = this.editingPaymentMethodId === null;
    this.savingPaymentMethod.set(true);
    const request = this.data.savePaymentMethod(this.editingPaymentMethodId, {
      ...this.paymentMethodForm,
      nombre: this.paymentMethodForm.nombre.trim(),
      requiereReferencia: this.paymentMethodForm.modoReferencia === 'OBLIGATORIA'
    });
    request.pipe(finalize(() => this.savingPaymentMethod.set(false))).subscribe({
      next: (method) => {
        this.upsertPaymentMethod(method);
        this.paymentEditorOpen.set(false);
        this.editingPaymentMethodId = null;
        this.resetPaymentMethodForm();
        this.qrImageError.set('');
        this.setNotice(wasCreating ? 'Método de pago creado correctamente.' : 'Cambios guardados correctamente.');
      },
      error: (error: unknown) => this.fail(error)
    });
  }
  onQrImageSelected(event: Event, target: 'admin' | 'settings' = 'admin'): void {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      this.qrImageError.set('Selecciona una imagen PNG, JPEG o WebP.');
      input.value = '';
      return;
    }

    if (file.size > 512 * 1024) {
      this.qrImageError.set('La imagen debe pesar 512 KiB o menos.');
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        this.qrImageError.set('No se pudo leer la imagen. Inténtalo nuevamente.');
        return;
      }

      if (target === 'settings') this.yapeForm = { imagenQr: reader.result };
      else this.paymentMethodForm = { ...this.paymentMethodForm, imagenQr: reader.result };
      this.qrImageError.set('');
    };
    reader.onerror = () => this.qrImageError.set('No se pudo leer la imagen. Inténtalo nuevamente.');
    reader.readAsDataURL(file);
    input.value = '';
  }

  removeQrImage(target: 'admin' | 'settings' = 'admin'): void {
    if (target === 'settings') this.yapeForm = { imagenQr: '' };
    else this.paymentMethodForm = { ...this.paymentMethodForm, imagenQr: '' };
    this.qrImageError.set('');
  }

  cancelPaymentEdit(): void {
    this.paymentEditorOpen.set(false);
    this.editingPaymentMethodId = null;
    this.resetPaymentMethodForm();
    this.qrImageError.set('');
  }

  togglePaymentMethod(method: PaymentMethod): void {
    this.pendingPaymentMethod.set(method);
    this.paymentConfirmation.set('status');
  }

  private persistPaymentMethodState(): void {
    const method = this.pendingPaymentMethod();
    if (!method || this.changingPaymentMethodState()) return;
    this.changingPaymentMethodState.set(true);
    this.data.setPaymentMethodActive(method.id, !method.activo)
      .pipe(finalize(() => this.changingPaymentMethodState.set(false)))
      .subscribe({
        next: (updated) => {
          this.upsertPaymentMethod(updated);
          this.pendingPaymentMethod.set(null);
          this.setNotice(updated.activo ? 'Método de pago activado.' : 'Método de pago desactivado.');
        },
        error: (error: unknown) => this.fail(error)
      });
  }

  private upsertPaymentMethod(method: PaymentMethod): void {
    const methods = this.allPaymentMethods().filter((item) => item.id !== method.id);
    methods.push(method);
    methods.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    this.allPaymentMethods.set(methods);
    this.paymentMethods.set(methods.filter((item) => item.activo));
  }

  private resetPaymentMethodForm(): void {
    this.paymentMethodForm = {
      nombre: '', requiereReferencia: false, modoReferencia: 'NO_REQUERIDA', imagenQr: '', activo: true
    };
  }
  saveYapeMethod(): void {
    const method = this.yapeMethod;
    const request = {
      nombre: method?.nombre ?? 'Yape',
      requiereReferencia: method?.requiereReferencia ?? false,
      modoReferencia: method?.modoReferencia ?? (method?.requiereReferencia ? 'OBLIGATORIA' : 'NO_REQUERIDA'),
      activo: method?.activo ?? true,
      imagenQr: this.yapeForm.imagenQr
    };
    const save = this.data.savePaymentMethod(method?.id ?? null, request);
    save.subscribe({
      next: () => {
        this.data.paymentMethodsAdmin().subscribe({
          next: (methods) => {
            this.allPaymentMethods.set(methods);
            this.paymentMethods.set(methods.filter((item) => item.activo));
            this.yapeForm = {
              imagenQr: methods.find((item) => item.nombre.trim().toLocaleLowerCase('es') === 'yape')?.imagenQr ?? ''
            };
            this.qrImageError.set('');
            this.setNotice('Código QR de Yape guardado.');
          },
          error: (error: unknown) => this.fail(error)
        });
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  saveConfiguration(): void {
    if (this.savingConfiguration()) return;
    this.error.set('');
    this.setNotice('');
    const validation = this.business.validateAndNormalizeConfiguration(this.settingsForm);
    if (!validation.request) {
      this.error.set(validation.error ?? 'Revisa los datos de configuración.');
      return;
    }
    this.savingConfiguration.set(true);
    this.data.saveConfiguration(validation.request).pipe(finalize(() => this.savingConfiguration.set(false))).subscribe({
      next: (configuration) => {
        this.businessConfiguration.set(configuration);
        this.settingsForm = { ...configuration };
        this.currencyPreferenceLoaded = true;
        this.setNotice('Configuración del negocio guardada.');
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  toggleBusinessData(): void {
    this.businessDataExpanded.update((expanded) => !expanded);
  }

  togglePrinterHelp(): void {
    this.printerHelpExpanded.update((expanded) => !expanded);
  }

  toggleSubscription(): void {
    this.subscriptionExpanded.update((expanded) => !expanded);
  }

  togglePaymentSettings(): void {
    this.paymentSettingsExpanded.update((expanded) => !expanded);
  }

  toggleSellersSettings(): void {
    this.sellersSettingsExpanded.update((expanded) => !expanded);
  }

  toggleCategoriesSettings(): void {
    this.categoriesSettingsExpanded.update((expanded) => !expanded);
  }

  openPrinterDialog(): void {
    this.printPage();
  }

  async startScanner(purpose?: ScannerPurpose): Promise<void> {
    if (this.scannerCloseTimer) clearTimeout(this.scannerCloseTimer);
    this.scannerCloseTimer = undefined;
    this.scannerClosing.set(false);
    this.scannerPurpose = purpose ?? (
      this.section() === 'inventario' ? 'inventory'
        : this.section() === 'productos' ? 'product'
          : 'pos'
    );
    this.error.set('');
    this.scannerOpen.set(true);
    if (this.section() !== 'pos') this.scannerDialogVisible.set(true);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      const message = 'La cámara requiere una conexión HTTPS segura. En el teléfono, abre la aplicación mediante su dirección HTTPS.';
      this.scannerError.set(message);
      if (this.scannerPurpose !== 'pos') this.error.set(message);
      return;
    }
    if (this.scannerRunning()) return;

    const session = ++this.scannerSession;
    this.scannerError.set('');
    this.setScannerMessage('Centra el c\u00f3digo de barras y mant\u00e9n la c\u00e1mara estable.');
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    if (session !== this.scannerSession) return;
    const video = this.scannerVideo?.nativeElement;
    if (!video) {
      this.scannerOpen.set(this.scannerPurpose !== 'pos');
      const message = 'No se pudo preparar la vista de la cámara. Intenta de nuevo.';
      this.scannerError.set(message);
      if (this.scannerPurpose !== 'pos') this.error.set(message);
      return;
    }

    try {
      const { BrowserMultiFormatOneDReader, BarcodeFormat } = await import('@zxing/browser');
      this.barcodeReader ??= new BrowserMultiFormatOneDReader(undefined, {
        delayBetweenScanAttempts: 80,
        delayBetweenScanSuccess: 120
      });
      this.barcodeReader.possibleFormats = [
        BarcodeFormat.EAN_13,
        BarcodeFormat.EAN_8,
        BarcodeFormat.UPC_A,
        BarcodeFormat.UPC_E,
        BarcodeFormat.CODE_128
      ];
      const preferredCamera = this.selectedCameraId();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          ...(preferredCamera
            ? { deviceId: { ideal: preferredCamera } }
            : { facingMode: { ideal: 'environment' } }),
          width: { ideal: 960 },
          height: { ideal: 540 },
          frameRate: { ideal: 30, max: 30 }
        }
      });
      if (session !== this.scannerSession) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const cameras = await BrowserMultiFormatOneDReader.listVideoInputDevices().catch(() => []);
      if (session !== this.scannerSession) {
        stream.getTracks().forEach((cameraTrack) => cameraTrack.stop());
        return;
      }
      this.scannerCameras.set(cameras);
      const track = stream.getVideoTracks()[0];
      const activeCameraId = track?.getSettings().deviceId || preferredCamera || '';
      if (activeCameraId) this.selectedCameraId.set(activeCameraId);
      try {
        await track?.applyConstraints({ advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] });
      } catch {
        // Many mobile cameras focus automatically or do not expose focusMode.
      }
      const controls = await this.barcodeReader.decodeFromStream(stream, video,
        (result, decodeError) => {
          if (result) {
            this.lastBarcodeDetectedAt = Date.now();
            this.zone.run(() => {
              this.scannerDetected.set(true);
              if (this.scannerDetectedTimer) clearTimeout(this.scannerDetectedTimer);
              this.scannerDetectedTimer = setTimeout(() => {
                this.scannerDetected.set(false);
                this.scannerDetectedTimer = undefined;
              }, 500);
              this.handleScannedBarcode(result.getText());
            });
          } else if (decodeError?.name === 'NotFoundException') {
            if (Date.now() - this.lastBarcodeDetectedAt > 450) {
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
      this.detectScannerTorchSupport(video);
    } catch (error) {
      if (session !== this.scannerSession) return;
      const purpose = this.scannerPurpose;
      this.stopScanner(purpose === 'pos');
      if (purpose !== 'pos') this.scannerOpen.set(true);
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        this.scannerError.set('Permite el acceso a la cámara en el navegador y vuelve a intentarlo.');
      } else if (error instanceof DOMException && error.name === 'NotFoundError') {
        this.scannerError.set('Este dispositivo no tiene una cámara disponible.');
      } else {
        this.scannerError.set(error instanceof Error ? error.message : 'No se pudo iniciar la cámara.');
      }
      if (this.scannerPurpose !== 'pos') this.error.set(this.scannerError());
    }
  }

  stopScanner(closeDialog = true): void {
    this.scannerSession += 1;
    this.scannerControls?.stop();
    this.scannerControls = undefined;
    this.releaseScannerStream();
    if (closeDialog) {
      this.scannerOpen.set(false);
      this.setScannerMessage('');
      this.lastScannedBarcode = '';
      this.lastBarcodeDetectedAt = 0;
      this.scannerDetected.set(false);
      if (this.scannerDetectedTimer) clearTimeout(this.scannerDetectedTimer);
      this.scannerDetectedTimer = undefined;
    }
    this.scannerRunning.set(false);
    this.scannerPaused.set(false);
    this.scannerTorchSupported.set(false);
    this.scannerTorchEnabled.set(false);
    if (!closeDialog) return;

    if (this.scannerCloseTimer) clearTimeout(this.scannerCloseTimer);
    if (this.scannerDialogVisible()) {
      this.scannerClosing.set(true);
      this.scannerCloseTimer = setTimeout(() => {
        this.scannerDialogVisible.set(false);
        this.scannerClosing.set(false);
        this.scannerCloseTimer = undefined;
      }, 200);
    } else {
      this.scannerClosing.set(false);
    }
  }

  async changeScannerCamera(cameraId: string): Promise<void> {
    this.selectedCameraId.set(cameraId);
    if (!this.scannerRunning()) return;
    this.scannerTorchEnabled.set(false);
    this.scannerTorchSupported.set(false);
    this.scannerControls?.stop();
    this.scannerControls = undefined;
    this.releaseScannerStream();
    this.scannerRunning.set(false);
    await this.startScanner(this.scannerPurpose);
  }

  async toggleScannerPause(): Promise<void> {
    const video = this.scannerVideo?.nativeElement;
    if (!video || !this.scannerRunning()) return;
    if (this.scannerPaused()) {
      try {
        await video.play();
        this.scannerPaused.set(false);
        this.setScannerMessage('');
      } catch {
        this.scannerError.set('No se pudo reanudar la cámara. Intenta iniciarla de nuevo.');
      }
      return;
    }
    video.pause();
    this.scannerPaused.set(true);
    this.setScannerMessage('Escaneo pausado.');
  }

  async toggleScannerTorch(): Promise<void> {
    const track = this.currentScannerTrack();
    if (!track || !this.scannerTorchSupported()) return;

    const enabled = !this.scannerTorchEnabled();
    try {
      await track.applyConstraints({
        advanced: [{ torch: enabled } as MediaTrackConstraintSet]
      });
      this.scannerTorchEnabled.set(enabled);
      this.scannerError.set('');
    } catch {
      this.scannerTorchEnabled.set(false);
      this.scannerError.set('No se pudo cambiar la linterna. Puede que la cámara no lo permita ahora.');
    }
  }

  registerScannedProduct(): void {
    const codigoBarras = this.unmatchedBarcode();
    if (!codigoBarras || !this.canManageProducts()) return;
    this.stopScanner();
    void this.router.navigate(['/productos'], { queryParams: { codigoBarras } });
  }

  private handleScannedBarcode(rawBarcode: string): void {
    if (!this.scannerOpen() || this.scannerPaused()) return;
    const codigoBarras = rawBarcode.trim();
    if (this.scannerPurpose === 'product') {
      this.productForm = { ...this.productForm, codigoBarras };
      this.setNotice('Código de barras capturado.');
      this.stopScanner();
      return;
    }
    this.lookupProductByBarcode(rawBarcode, this.scannerPurpose === 'inventory' ? 'inventory' : 'scanner');
  }

  lookupManualBarcode(): void {
    const codigoBarras = this.manualBarcode.trim();
    if (!codigoBarras || this.barcodeLookupPending()) return;
    this.setManualLookupMessage(`Buscando el código ${codigoBarras}…`);
    this.lookupProductByBarcode(codigoBarras, 'manual');
  }

  private lookupProductByBarcode(rawBarcode: string, source: 'scanner' | 'inventory' | 'manual'): void {
    const codigoBarras = rawBarcode.trim();
    if (!codigoBarras || this.barcodeLookupPending()
      || (source !== 'manual' && codigoBarras === this.lastScannedBarcode)) {
      return;
    }
    if (source !== 'manual') {
      this.lastScannedBarcode = codigoBarras;
    }
    this.barcodeLookupPending.set(true);
    this.scannerError.set('');
    this.unmatchedBarcode.set('');
    if (source !== 'manual') this.setScannerMessage(`Buscando el código ${codigoBarras}…`);
    this.data.lookupBarcode(codigoBarras, source === 'inventory').pipe(
      finalize(() => this.barcodeLookupPending.set(false))
    ).subscribe({
      next: (product) => {
        this.error.set('');
        if (source === 'inventory') {
          this.setNotice(`${product.nombre} agregado al inventario.`);
          this.loadInventory();
          return;
        }
        this.addToCart(product);
        if (!this.error()) {
          this.setNotice(`${product.nombre} se agregó al carrito.`);
          const message = `${product.nombre} agregado. Puedes escanear otro producto.`;
          if (source === 'scanner') this.setScannerMessage(message, true);
          else this.setManualLookupMessage(`${product.nombre} se agregó al carrito.`, true);
        } else {
          const message = 'Código reconocido, pero revisa el stock disponible.';
          if (source === 'scanner') this.setScannerMessage(message, true);
          else this.setManualLookupMessage(message, true);
        }
      },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) {
          if (source !== 'manual') this.unmatchedBarcode.set(codigoBarras);
          const message = 'No se encontró un producto activo con este código.';
          if (source !== 'manual') this.setScannerMessage(message, true);
          else this.setManualLookupMessage(message, true);
          return;
        }
        const body = error instanceof HttpErrorResponse
          ? error.error as { message?: string } | null
          : null;
        const message = body?.message ?? 'No se pudo consultar el producto. Verifica la conexión con el backend.';
        if (source !== 'manual') this.scannerError.set(message);
        else this.setManualLookupMessage(message);
      }
    });
  }

  private detectScannerTorchSupport(video: HTMLVideoElement): void {
    try {
      const track = this.currentScannerTrack(video);
      const capabilities = track?.getCapabilities?.() as (MediaTrackCapabilities & { torch?: boolean }) | undefined;
      const supported = Boolean(track && typeof track.applyConstraints === 'function' && capabilities?.torch);
      this.scannerTorchSupported.set(supported);
      if (!supported) this.scannerTorchEnabled.set(false);
    } catch {
      this.scannerTorchSupported.set(false);
      this.scannerTorchEnabled.set(false);
    }
  }

  private currentScannerTrack(video = this.scannerVideo?.nativeElement): MediaStreamTrack | null {
    const stream = video?.srcObject;
    return typeof MediaStream !== 'undefined' && stream instanceof MediaStream
      ? stream.getVideoTracks()[0] ?? null
      : null;
  }

  private releaseScannerStream(): void {
    const video = this.scannerVideo?.nativeElement;
    if (typeof MediaStream !== 'undefined' && video?.srcObject instanceof MediaStream) {
      video.srcObject.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
    }
    video?.pause();
  }

  addToCart(product: Product): void {
    const stock = this.inventory().find((item) => item.productoId === product.id)?.stockActual ?? 0;
    if (!this.cartFacade.addProduct(product, stock)) {
      this.error.set(`Stock insuficiente para ${product.nombre}. Disponible: ${stock}.`);
      return;
    }
    this.error.set('');
    this.toastKind.set('success');
    this.setNotice(`${product.nombre} agregado | ${this.currencySymbol} ${product.precioVenta.toFixed(2)}`);
    this.triggerCartFeedback(product.id);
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
    this.cartFacade.setQuantity(productId, quantity);
    this.triggerCartFeedback(productId);
  }

  quantityStep(product: Product): number {
    return product.unidadVenta === 'KILOGRAMO' ? 0.1 : 1;
  }

  updateQuantityFromInput(product: Product, event: Event): void {
    const quantity = Number((event.target as HTMLInputElement).value);
    if (Number.isFinite(quantity)) this.changeQuantity(product.id, quantity);
  }

  private triggerCartFeedback(productId: number): void {
    this.cartFeedback.set(true);
    this.cartFeedbackProductId.set(productId);
    if (this.cartFeedbackTimer) clearTimeout(this.cartFeedbackTimer);
    this.cartFeedbackTimer = setTimeout(() => {
      this.cartFeedback.set(false);
      this.cartFeedbackProductId.set(null);
      this.cartFeedbackTimer = undefined;
    }, 220);
  }

  removeFromCart(productId: number): void {
    const removed = this.cartFacade.removeProduct(productId);
    if (removed) {
      if (!this.cart().length) {
        this.saleDiscount = 0;
        this.resetPaymentDetails();
      }
      this.toastKind.set('success');
      this.setNotice(`${removed.product.nombre} se quitó del carrito.`);
    }
  }

  completeSale(): void {
    if (this.saleSubmitting()) return;
    const validation = this.saleCheckoutValidation;
    if (!validation.request) {
      this.error.set(validation.error ?? 'Revisa los datos de la venta.');
      return;
    }
    const printWindow = this.openReceiptWindow();
    this.error.set('');
    this.saleSubmitting.set(true);
    this.data.createSale(validation.request).subscribe({
      next: (sale) => {
        this.cartFacade.clear();
        this.saleDiscount = 0;
        this.resetPaymentDetails();
        this.closeCheckout();
        this.setNotice(`Venta ${sale.numeroComprobante} registrada correctamente.`);
        this.toastKind.set('success');
        this.loadPos();
        this.printReceipt(sale, printWindow);
      },
      error: (error: unknown) => {
        try { printWindow?.close(); } catch { /* The sale error remains the primary feedback. */ }
        this.saleSubmitting.set(false);
        this.fail(error);
      },
      complete: () => this.saleSubmitting.set(false)
    });
  }

  cancelSale(sale: Sale): void {
    const motivo = window.prompt(`Motivo para anular ${sale.numeroComprobante}:`);
    if (!motivo?.trim()) return;
    this.data.cancelSale(sale.id, motivo.trim()).subscribe({
      next: () => {
        this.setNotice(`Venta ${sale.numeroComprobante} anulada y stock restituido.`);
        if (this.selectedSale()?.id === sale.id) this.closeSaleDetails();
        this.loadSales();
      },
      error: (error: unknown) => this.fail(error)
    });
  }

  printReceipt(sale: Sale, preparedWindow?: Window | null): boolean {
    let printWindow: Window | null = preparedWindow ?? null;
    if (preparedWindow === undefined) printWindow = this.openReceiptWindow();
    if (!printWindow) {
      this.error.set('La venta se guardó, pero el navegador bloqueó la impresión. Permite ventanas emergentes y reimprime desde el historial.');
      return false;
    }
    try {
      printWindow.document.open();
      printWindow.document.write(this.receiptDocument(sale));
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
      return true;
    } catch {
      try { printWindow.close(); } catch { /* Keep the saved sale and report the print failure. */ }
      this.error.set('La venta se guardó, pero no se pudo abrir el comprobante. Puedes reimprimirlo desde el historial.');
      return false;
    }
  }

  private openReceiptWindow(): Window | null {
    try {
      return window.open('', '_blank', 'width=420,height=640');
    } catch {
      return null;
    }
  }

  private receiptDocument(sale: Sale): string {
    const configuration = this.businessConfiguration();
    const name = this.settingsForm.nombre || configuration?.nombre || 'VendeYA';
    const currencySymbol = this.settingsForm.simboloMoneda?.trim() || 'S/';
    const currencyCode = this.settingsForm.moneda || 'PEN';
    const paperSize = this.settingsForm.tamanoPapel === '80' ? '80' : '58';
    const format = (amount: number) => `${currencySymbol} ${amount.toFixed(2)} ${currencyCode}`;
    const escape = (value: string | number) => this.escapeHtml(String(value));
    const lines = sale.detalles.map((line) =>
      `<tr><td>${escape(line.producto)}<small>${escape(line.cantidad)} × ${format(line.precioUnitario)}</small></td><td>${format(line.subtotal)}</td></tr>`
    ).join('');
    const footer = this.settingsForm.mensajePieTicket?.trim() || '';
    const details = [
      this.settingsForm.identificacionFiscal && `<p>${escape(this.settingsForm.identificacionFiscal)}</p>`,
      this.settingsForm.direccion && `<p>${escape(this.settingsForm.direccion)}</p>`,
      this.settingsForm.telefono && `<p>${escape(this.settingsForm.telefono)}</p>`,
      `<p>Método de pago: ${escape(this.paymentNames(sale))}</p>`
    ].filter(Boolean).join('');
    const subtotal = `<p><span>Subtotal (sin IGV)</span><span>${format(sale.subtotal)}</span></p>`;
    const discount = sale.descuento > 0
    ? `<p><span>Descuento</span><span>− ${format(sale.descuento)}</span></p>`
    : '';
    const tax = `<p><span>IGV (18%)</span><span>${format(sale.impuesto)}</span></p>`;
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escape(sale.numeroComprobante)}</title><style>
      @page{size:${paperSize}mm auto;margin:4mm}*{box-sizing:border-box}body{width:${paperSize}mm;max-width:100%;margin:0 auto;color:#172321;font:12px/1.4 Arial,sans-serif}
      header{text-align:center;border-bottom:1px dashed #7b8581;padding:0 0 10px}h1{font-size:18px;margin:0 0 4px}p{margin:2px 0}
      .meta{padding:9px 0;border-bottom:1px dashed #7b8581}.meta p{display:flex;justify-content:space-between;gap:6px}
      table{width:100%;border-collapse:collapse;margin:8px 0}td{padding:5px 0;vertical-align:top}td:last-child{text-align:right;white-space:nowrap}td small{display:block;color:#54615d}
    .totals p{display:flex;justify-content:space-between;gap:6px}.total{display:flex;justify-content:space-between;border-top:1px dashed #7b8581;padding-top:8px;font-size:15px;font-weight:700}
      footer{text-align:center;border-top:1px dashed #7b8581;margin-top:10px;padding-top:10px;overflow-wrap:anywhere}
      @media screen{body{padding:12px}}
    </style></head><body><header><h1>${escape(name)}</h1>${details}<p>Comprobante: ${escape(sale.numeroComprobante)}</p></header>
      <section class="meta"><p><span>Fecha</span><span>${escape(new Date(sale.fechaVenta).toLocaleString('es-PE'))}</span></p><p><span>Vendedor</span><span>${escape(sale.vendedor)}</span></p></section>
    <table><tbody>${lines}</tbody></table><div class="totals">${subtotal}${discount}${tax}<div class="total"><span>Total</span><span>${format(sale.total)}</span></div></div>
      ${footer ? `<footer>${escape(footer)}</footer>` : ''}</body></html>`;
  }

  printPage(): void {
    window.print();
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character] ?? character);
  }

  private fail(error: unknown): void {
    this.loading.set(false);
    if (error instanceof HttpErrorResponse) {
      const body = error.error as { message?: string; validationErrors?: Record<string, string> } | null;
      const message = body?.message ?? `La API respondió con error ${error.status}. Verifica que el backend esté ejecutándose.`;
      const details = Object.entries(body?.validationErrors ?? {})
        .map(([field, detail]) => `${field}: ${detail}`)
        .join('; ');
      this.error.set(details ? `${message} (${details})` : message);
      return;
    }
    const detail = error instanceof Error ? error.message.trim() : '';
    this.error.set(detail
      ? `Ocurrió un error inesperado: ${detail}`
      : 'Ocurrió un error inesperado al comunicarse con el sistema.');
  }
}
