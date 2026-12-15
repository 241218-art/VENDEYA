import { inject, Injectable, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { catchError, forkJoin, map, of, switchMap, tap, throwError } from 'rxjs';
import type { Observable } from 'rxjs';
import { AuthService } from '../core/auth.service';
import { PosApiService } from '../core/pos-api.service';
import type {
  Category,
  ProductRegistrationRequestState,
  Seller
} from '../core/pos-api.service';

@Injectable({ providedIn: 'root' })
export class WorkspaceDataFacade {
  readonly categoryLoadFailed = signal(false);
  private readonly api = inject(PosApiService);
  private readonly auth = inject(AuthService);

  dashboard() {
    return forkJoin({ products: this.api.products(), inventory: this.api.inventory(), sales: this.api.sales() });
  }

  catalog() {
    return forkJoin({ products: this.api.products(), categories: this.api.categories() });
  }

  inventory() {
    return forkJoin({
      inventory: this.api.inventory(),
      products: this.api.products(),
      movements: this.api.inventoryMovements(),
      categories: this.api.categories().pipe(catchError(() => of([] as Category[])))
    });
  }

  pointOfSale() {
    const sellers = this.auth.hasRole('ADMIN')
      ? this.api.sellers().pipe(map((items) => items.filter((seller) => seller.activo)))
      : this.api.currentSeller().pipe(map((seller) => seller.activo ? [seller] : []));
    return forkJoin({
      products: this.api.products(),
      inventory: this.api.inventory(),
      sellers,
      paymentMethods: this.api.paymentMethods(),
      configuration: this.api.businessConfiguration().pipe(catchError(() => of(null))),
      categories: this.api.categories().pipe(
        tap(() => this.categoryLoadFailed.set(false)),
        catchError(() => {
          this.categoryLoadFailed.set(true);
          return of([] as Category[]);
        })
      )
    });
  }

  sales() {
    return forkJoin({
      sales: this.api.sales(),
      configuration: this.api.businessConfiguration().pipe(catchError(() => of(null)))
    });
  }

  configuration() {
    const sellers = this.auth.hasRole('ADMIN') ? this.api.sellers() : of([] as Seller[]);
    return forkJoin({
      configuration: this.api.businessConfiguration().pipe(catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) return of(null);
        return throwError(() => error);
      })),
      categories: this.api.categories(),
      methods: this.api.allPaymentMethods(),
      sellers
    });
  }

  currencyPreference() {
    return this.api.businessConfiguration().pipe(catchError(() => of(null)));
  }

  sellersList() { return this.api.sellers(); }
  paymentMethodsAdmin() { return this.api.allPaymentMethods(); }
  categoriesList() { return this.api.categories(); }
  saveCategory(id: number | null, form: { nombre: string; descripcion: string }) {
    return id ? this.api.updateCategory(id, form) : this.api.createCategory(form);
  }
  setCategoryActive(id: number, active: boolean) { return this.api.setCategoryActive(id, active); }
  saveProduct(id: number | null, form: Parameters<PosApiService['createProduct']>[0]) {
    return id ? this.api.updateProduct(id, form) : this.api.createProduct(form);
  }
  setProductActive(id: number, active: boolean) { return this.api.setProductActive(id, active); }
  requestProductRegistration(codigoBarras: string) { return this.api.requestProductRegistration(codigoBarras); }
  requestProductRegistrationByName(nombreSugerido: string) {
    return this.api.requestProductRegistrationByName(nombreSugerido);
  }
  pendingProductRegistrationRequests() { return this.api.pendingProductRegistrationRequests(); }
  updateProductRegistrationRequest(id: number, estado: ProductRegistrationRequestState) {
    return this.api.updateProductRegistrationRequest(id, estado);
  }
  moveInventory(form: Parameters<PosApiService['moveInventory']>[0]) { return this.api.moveInventory(form); }
  createSeller(form: Parameters<PosApiService['createSeller']>[0]) { return this.api.createSeller(form); }
  sendSellerInvitation(id: number) { return this.api.sendSellerInvitation(id); }
  setSellerActive(id: number, active: boolean) { return this.api.setSellerActive(id, active); }
  savePaymentMethod(id: number | null, form: Parameters<PosApiService['createPaymentMethod']>[0]) {
    return id ? this.api.updatePaymentMethod(id, form) : this.api.createPaymentMethod(form);
  }
  setPaymentMethodActive(id: number, active: boolean) { return this.api.setPaymentMethodActive(id, active); }
  saveConfiguration(form: Parameters<PosApiService['saveBusinessConfiguration']>[0]) {
    return this.api.saveBusinessConfiguration(form);
  }
  lookupBarcode(barcode: string, registerInventoryEntry: boolean) {
    return this.api.productByBarcode(barcode).pipe(switchMap((product) => registerInventoryEntry
      ? this.api.moveInventory({
        productoId: product.id,
        tipo: 'ENTRADA',
        cantidad: 1,
        motivo: 'Entrada por escáner'
      }).pipe(map(() => product))
      : of(product)
    ));
  }
  createSale(request: Parameters<PosApiService['createSale']>[0]) { return this.api.createSale(request); }
  cancelSale(id: number, reason: string) { return this.api.cancelSale(id, reason); }

  createMissingBaseCategories(categories: Category[], baseNames: string[], keyFor: (name: string) => string): Observable<Category[]> {
    const existing = new Set(categories.map((category) => keyFor(category.nombre)));
    const missing = baseNames.filter((name) => !existing.has(keyFor(name)));
    if (!missing.length) return of(categories);
    return forkJoin(missing.map((nombre) => this.api.createCategory({ nombre, descripcion: '' }))).pipe(
      switchMap(() => this.api.categories())
    );
  }
}
