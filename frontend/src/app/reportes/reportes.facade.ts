import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, finalize, forkJoin, of, throwError } from 'rxjs';
import type { SalesReportFilters } from '../core/pos-api.service';
import type { BusinessConfiguration, PaymentMethod, Product, SalesReport, Seller } from '../core/pos-api.service';
import { PosApiService } from '../core/pos-api.service';

@Injectable({ providedIn: 'root' })
export class ReportesFacade {
  private readonly api = inject(PosApiService);

  readonly report = signal<SalesReport | null>(null);
  readonly sellers = signal<Seller[]>([]);
  readonly products = signal<Product[]>([]);
  readonly paymentMethods = signal<PaymentMethod[]>([]);
  readonly businessConfiguration = signal<BusinessConfiguration | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly currencyCode = computed(() => this.businessConfiguration()?.moneda || 'PEN');
  readonly currencySymbol = computed(() => this.businessConfiguration()?.simboloMoneda?.trim() || 'S/');

  load(filters: SalesReportFilters): void {
    this.error.set('');
    this.loading.set(true);

    forkJoin({
      report: this.api.salesReport(filters),
      sellers: this.api.sellers(),
      products: this.api.products(),
      paymentMethods: this.api.allPaymentMethods(),
      configuration: this.api.businessConfiguration().pipe(
        catchError((error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) return of(null);
          return throwError(() => error);
        })
      )
    }).pipe(
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: ({ report, sellers, products, paymentMethods, configuration }) => {
        this.report.set(report);
        this.sellers.set(sellers);
        this.products.set(products);
        this.paymentMethods.set(paymentMethods);
        this.businessConfiguration.set(configuration);
      },
      error: (error: unknown) => this.error.set(this.messageFor(error))
    });
  }

  private messageFor(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const body: unknown = error.error;
      if (typeof body === 'object' && body !== null && 'message' in body
          && typeof body.message === 'string' && body.message.trim()) {
        return body.message;
      }
    }
    return 'No se pudo cargar el reporte de ventas.';
  }
}
