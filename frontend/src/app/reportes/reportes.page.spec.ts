import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ReportesPage } from './reportes.page';
import { ReportesFacade } from './reportes.facade';

describe('ReportesPage', () => {
  it('sends the selected optional filters to its facade', () => {
    const facade = {
      report: signal(null),
      sellers: signal([]),
      products: signal([]),
      paymentMethods: signal([]),
      businessConfiguration: signal(null),
      loading: signal(false),
      error: signal(''),
      currencyCode: signal('PEN'),
      currencySymbol: signal('S/'),
      load: vi.fn()
    };
    TestBed.configureTestingModule({
      imports: [ReportesPage],
      providers: [
        { provide: ReportesFacade, useValue: facade },
        provideRouter([])
      ]
    });
    const fixture = TestBed.createComponent(ReportesPage);
    const page = fixture.componentInstance;
    page.reportSellerId = 3;
    page.reportPaymentMethodId = 5;
    page.reportProductId = 11;
    page.reportStatus = 'COMPLETADA';
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.reports-back')?.getAttribute('href'))
      .toBe('/dashboard');
    facade.load.mockClear();

    page.refreshReport();

    expect(facade.load).toHaveBeenCalledWith({
      desde: page.reportStart,
      hasta: page.reportEnd,
      vendedorId: 3,
      metodoPagoId: 5,
      estado: 'COMPLETADA',
      productoId: 11
    });
    fixture.destroy();
  });
});
