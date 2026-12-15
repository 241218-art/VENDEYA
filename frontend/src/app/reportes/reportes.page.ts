import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { SalesReportFilters } from '../core/pos-api.service';
import { ReportesFacade } from './reportes.facade';
import { OptionPickerComponent, type OptionPickerItem } from '../shared/option-picker.component';

type ReportStatus = '' | 'COMPLETADA' | 'ANULADA';

@Component({
  selector: 'app-reportes-page',
  standalone: true,
  imports: [CommonModule, FormsModule, CurrencyPipe, DatePipe, RouterLink, OptionPickerComponent],
  templateUrl: './reportes.page.html'
})
export class ReportesPage implements OnInit {
  readonly facade = inject(ReportesFacade);
  readonly validationError = signal('');

  reportEnd = this.dateInput(new Date());
  reportStart = this.dateInput(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  reportSellerId: number | null = null;
  reportPaymentMethodId: number | null = null;
  reportProductId: number | null = null;
  reportStatus: ReportStatus = '';

  get sellerOptions(): OptionPickerItem[] {
    return [{ value: null, label: 'Todos los vendedores' }, ...this.facade.sellers().map((seller) => ({
      value: seller.id, label: `${seller.nombres} ${seller.apellidos}`.trim()
    }))];
  }

  get paymentMethodOptions(): OptionPickerItem[] {
    return [{ value: null, label: 'Todos los métodos' }, ...this.facade.paymentMethods().map((method) => ({ value: method.id, label: method.nombre }))];
  }

  get statusOptions(): OptionPickerItem[] {
    return [
      { value: '', label: 'Todos los estados' },
      { value: 'COMPLETADA', label: 'Completada' },
      { value: 'ANULADA', label: 'Anulada' }
    ];
  }

  get productOptions(): OptionPickerItem[] {
    return [{ value: null, label: 'Todos los productos' }, ...this.facade.products().map((product) => ({ value: product.id, label: product.nombre }))];
  }

  ngOnInit(): void {
    this.refreshReport();
  }

  refreshReport(): void {
    this.validationError.set('');
    if (this.reportStart && this.reportEnd && this.reportStart > this.reportEnd) {
      this.validationError.set('La fecha inicial no puede ser posterior a la fecha final.');
      return;
    }

    const filters: SalesReportFilters = {
      ...(this.reportStart ? { desde: this.reportStart } : {}),
      ...(this.reportEnd ? { hasta: this.reportEnd } : {}),
      ...(this.reportSellerId === null ? {} : { vendedorId: this.reportSellerId }),
      ...(this.reportPaymentMethodId === null ? {} : { metodoPagoId: this.reportPaymentMethodId }),
      ...(this.reportStatus === '' ? {} : { estado: this.reportStatus }),
      ...(this.reportProductId === null ? {} : { productoId: this.reportProductId })
    };
    this.facade.load(filters);
  }

  private dateInput(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }
}
