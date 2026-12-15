import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { PosApiService } from '../core/pos-api.service';
import type { SalesReport } from '../core/pos-api.service';
import { ReportesFacade } from './reportes.facade';

describe('ReportesFacade', () => {
  let facade: ReportesFacade;
  let api: {
    salesReport: ReturnType<typeof vi.fn>;
    sellers: ReturnType<typeof vi.fn>;
    products: ReturnType<typeof vi.fn>;
    allPaymentMethods: ReturnType<typeof vi.fn>;
    businessConfiguration: ReturnType<typeof vi.fn>;
  };
  const report: SalesReport = {
    cantidadCompletadas: 1,
    cantidadAnuladas: 0,
    totalIngresos: 12,
    ventas: []
  };

  beforeEach(() => {
    api = {
      salesReport: vi.fn(() => of(report)),
      sellers: vi.fn(() => of([])),
      products: vi.fn(() => of([])),
      allPaymentMethods: vi.fn(() => of([])),
      businessConfiguration: vi.fn(() => of({ nombre: 'VendeYA', moneda: 'PEN' }))
    };
    TestBed.configureTestingModule({
      providers: [ReportesFacade, { provide: PosApiService, useValue: api }]
    });
    facade = TestBed.inject(ReportesFacade);
  });

  it('loads the report and its filter data, and uses the configured currency', () => {
    const filters = { desde: '2026-01-01', hasta: '2026-01-31' };
    facade.load(filters);

    expect(api.salesReport).toHaveBeenCalledWith(filters);
    expect(facade.report()).toEqual(report);
    expect(facade.sellers()).toEqual([]);
    expect(facade.products()).toEqual([]);
    expect(facade.paymentMethods()).toEqual([]);
    expect(facade.currencyCode()).toBe('PEN');
    expect(facade.currencySymbol()).toBe('S/');
    expect(facade.loading()).toBe(false);
    expect(facade.error()).toBe('');
  });

  it('treats a missing business configuration as the default configuration', () => {
    api.businessConfiguration.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));

    facade.load({});

    expect(facade.businessConfiguration()).toBeNull();
    expect(facade.currencyCode()).toBe('PEN');
    expect(facade.currencySymbol()).toBe('S/');
  });

  it('shows backend messages for HTTP errors and a safe message otherwise', () => {
    api.salesReport.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 400,
      error: { message: 'El rango de fechas no es válido.' }
    })));
    facade.load({});
    expect(facade.error()).toBe('El rango de fechas no es válido.');
    expect(facade.loading()).toBe(false);

    api.salesReport.mockReturnValue(throwError(() => new HttpErrorResponse({
      status: 500,
      error: { message: '  ' }
    })));
    facade.load({});
    expect(facade.error()).toBe('No se pudo cargar el reporte de ventas.');
  });
});
