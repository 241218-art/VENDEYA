import { Injectable } from '@angular/core';
import { calculateIgv } from '../core/pos-cart.facade';
import type {
  Category,
  BusinessConfiguration,
  InventoryItem,
  PaymentMethod,
  PaymentReferenceMode,
  Product,
  Sale,
  SaleRequest,
  Seller
} from '../core/pos-api.service';
import type { CartLine } from '../core/pos-cart.facade';

export type SalesPeriod = 'TODAY' | 'WEEK' | 'MONTH' | 'ALL';
export type PrimaryPaymentName = 'Efectivo' | 'Yape' | 'Plin' | 'Tarjeta';

export interface SaleCheckout {
  cart: CartLine[];
  sellers: Seller[];
  selectedSellerId: number;
  paymentMethods: PaymentMethod[];
  selectedPaymentMethodId: number;
  discount: number;
  cashReceived: number | null;
  cardLastFour: string;
  cardType: string;
  cardOperationNumber: string;
  paymentReference: string;
}

export interface SaleValidation {
  request?: SaleRequest;
  error?: string;
}

export interface ConfigurationValidation {
  request?: BusinessConfiguration;
  error?: string;
}

@Injectable({ providedIn: 'root' })
export class WorkspaceBusinessFacade {
  validateAndNormalizeConfiguration(form: BusinessConfiguration): ConfigurationValidation {
    if (!form.nombre.trim()) return { error: 'El nombre comercial es obligatorio.' };
    if (!/^[A-Za-z]{3}$/.test(form.moneda.trim())) {
      return { error: 'La moneda debe usar un código de tres letras, como PEN.' };
    }
    if (form.correo) {
      const email = form.correo;
      const atIndex = email.indexOf('@');
      const lastDotIndex = email.lastIndexOf('.');
      if (/\s/.test(email)
        || atIndex <= 0
        || atIndex !== email.lastIndexOf('@')
        || lastDotIndex <= atIndex + 1
        || lastDotIndex === email.length - 1) {
        return { error: 'Ingresa un correo válido.' };
      }
    }
    return {
      request: {
        ...form,
        moneda: form.moneda.trim().toUpperCase(),
        simboloMoneda: form.simboloMoneda?.trim() || 'S/',
        mensajePieTicket: form.mensajePieTicket?.trim() || '',
        tamanoPapel: form.tamanoPapel || '58'
      }
    };
  }

  normalizeCategoryName(value: string | null | undefined): string {
    const normalized = (value ?? '').trim().replace(/\s+/g, ' ');
    if (!normalized) return '';
    return normalized
      .toLocaleLowerCase('es')
      .replace(/(^|[ \-_/])([a-záéíóúüñ])/g, (_, prefix: string, letter: string) => `${prefix}${letter.toLocaleUpperCase('es')}`);
  }

  categoryNormalizationKey(value: string | null | undefined): string {
    return (value ?? '').replace(/\s+/g, '').toLocaleLowerCase('es');
  }

  filterProducts(products: Product[], term: string, categoryId: number | null): Product[] {
    const normalizedTerm = term.trim().toLocaleLowerCase('es');
    return products.filter((product) =>
      (categoryId === null || product.categoriaId === categoryId)
      && (!normalizedTerm || `${product.nombre} ${product.codigo} ${product.codigoBarras ?? ''}`
        .toLocaleLowerCase('es').includes(normalizedTerm))
    );
  }

  filterInventory(
    inventory: InventoryItem[], products: Product[], categories: Category[], term: string, categoryId: number | null
  ): InventoryItem[] {
    const normalizedTerm = term.trim().toLocaleLowerCase('es');
    return inventory.filter((item) => {
      const product = products.find((candidate) => candidate.id === item.productoId);
      const categoryName = product?.categoriaNombre
        ?? categories.find((category) => category.id === product?.categoriaId)?.nombre
        ?? '';
      return (categoryId === null || product?.categoriaId === categoryId)
        && (!normalizedTerm || `${item.producto} ${item.codigo} ${product?.nombre ?? ''} ${categoryName}`
          .toLocaleLowerCase('es').includes(normalizedTerm));
    });
  }

  activeCategories(categories: Category[]): Category[] {
    const unique = new Map<string, Category>();
    for (const category of categories) {
      if (!category.activo) continue;
      const nombre = this.normalizeCategoryName(category.nombre);
      const key = nombre.toLocaleLowerCase('es');
      if (nombre && !unique.has(key)) unique.set(key, { ...category, nombre });
    }
    return Array.from(unique.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }

  inventoryCategories(categories: Category[], products: Product[]): Array<Pick<Category, 'id' | 'nombre'>> {
    const unique = new Map<string, { id: number; nombre: string }>();
    for (const category of categories) {
      if (!category.activo) continue;
      const nombre = this.normalizeCategoryName(category.nombre);
      const key = nombre.toLocaleLowerCase('es');
      if (nombre && !unique.has(key)) unique.set(key, { id: category.id, nombre });
    }
    if (!categories.length) {
      for (const product of products) {
        const nombre = this.normalizeCategoryName(product.categoriaNombre);
        const key = nombre.toLocaleLowerCase('es');
        if (product.categoriaId > 0 && nombre && !unique.has(key)) {
          unique.set(key, { id: product.categoriaId, nombre });
        }
      }
    }
    return Array.from(unique.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }

  filterSales(sales: Sale[], period: SalesPeriod, now = new Date()): Sale[] {
    if (period === 'ALL') return sales;
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let end: Date;
    if (period === 'TODAY') {
      end = new Date(start);
      end.setDate(end.getDate() + 1);
    } else if (period === 'WEEK') {
      start.setDate(start.getDate() - (start.getDay() + 6) % 7);
      end = new Date(start);
      end.setDate(end.getDate() + 7);
    } else {
      start.setDate(1);
      end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    }
    return sales.filter((sale) => {
      const date = new Date(sale.fechaVenta);
      return !Number.isNaN(date.getTime()) && date >= start && date < end;
    });
  }

  validateAndBuildSale(input: SaleCheckout): SaleValidation {
    const method = input.paymentMethods.find((item) => item.id === input.selectedPaymentMethodId);
    const sellerIsActive = input.sellers.some((seller) =>
      seller.id === input.selectedSellerId && seller.activo
    );
    if (!input.cart.length || !sellerIsActive || !method) {
      return { error: 'Selecciona un vendedor, un método de pago activo y agrega productos.' };
    }
    const subtotal = input.cart.reduce((sum, line) =>
      sum + Math.round((line.product.precioVenta * line.quantity + Number.EPSILON) * 100) / 100, 0);
    const discount = Math.round((Number(input.discount || 0) + Number.EPSILON) * 100) / 100;
    const taxableBase = Math.max(0, subtotal - discount);
    const total = Number((taxableBase + calculateIgv(taxableBase)).toFixed(2));
    if (!Number.isFinite(input.discount) || input.discount < 0 || input.discount > subtotal) {
      return { error: 'El descuento debe estar entre cero y el subtotal de la orden.' };
    }
    const methodName = method.nombre.trim().toLocaleLowerCase('es');
    const isCash = methodName === 'efectivo';
    const isCard = methodName === 'tarjeta';
    if (isCash && (typeof input.cashReceived !== 'number'
      || !Number.isFinite(input.cashReceived) || input.cashReceived < total)) {
      return { error: 'El monto recibido debe ser igual o mayor al total de la venta.' };
    }
    if (isCard && !/^\d{4}$/.test(input.cardLastFour)) {
      return { error: 'Ingresa los últimos cuatro dígitos de la tarjeta.' };
    }
    if (isCard && !input.cardOperationNumber.trim()) {
      return { error: 'Ingresa el número de operación de la tarjeta.' };
    }
    const referenceMode: PaymentReferenceMode = method.modoReferencia
      ?? (method.requiereReferencia ? 'OBLIGATORIA' : 'NO_REQUERIDA');
    if (referenceMode === 'OBLIGATORIA' && !isCash && !isCard && !input.paymentReference.trim()) {
      return { error: `El método ${method.nombre} necesita una referencia.` };
    }
    const reference = isCard
      ? `${input.cardType} · **** ${input.cardLastFour} · Operación ${input.cardOperationNumber.trim()}`
      : input.paymentReference.trim() || undefined;
    return {
      request: {
        vendedorId: input.selectedSellerId,
        descuento: discount,
        detalles: input.cart.map((line) => ({ productoId: line.product.id, cantidad: line.quantity })),
        pagos: [{
          metodoPagoId: input.selectedPaymentMethodId,
          monto: Number(total.toFixed(2)),
          ...(reference === undefined ? {} : { referencia: reference })
        }]
      }
    };
  }
}
