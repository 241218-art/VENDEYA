import { computed, Injectable, signal } from '@angular/core';
import type { Product } from './pos-api.service';

export interface CartLine {
  product: Product;
  quantity: number;
}

export const IGV_RATE = 0.18;

export function calculateIgv(base: number): number {
  return Math.round((Math.max(0, base) * IGV_RATE + Number.EPSILON) * 100) / 100;
}

@Injectable({ providedIn: 'root' })
export class PosCartFacade {
  readonly cart = signal<CartLine[]>([]);
  readonly subtotal = computed(() => this.cart().reduce(
    (sum, line) => sum + Math.round((line.product.precioVenta * line.quantity + Number.EPSILON) * 100) / 100,
    0
  ));
  readonly itemCount = computed(() => this.cart().reduce((sum, line) => sum + line.quantity, 0));

  addProduct(product: Product, availableStock: number): boolean {
    const existing = this.cart().find((line) => line.product.id === product.id);
    if ((existing?.quantity ?? 0) + 1 > availableStock) return false;

    this.cart.update((lines) => existing
      ? lines.map((line) => line.product.id === product.id
        ? { ...line, quantity: line.quantity + 1 }
        : line)
      : [...lines, { product, quantity: 1 }]
    );
    return true;
  }

  setQuantity(productId: number, quantity: number): void {
    this.cart.update((lines) => lines.map((line) =>
      line.product.id === productId ? { ...line, quantity } : line
    ));
  }

  removeProduct(productId: number): CartLine | undefined {
    const removed = this.cart().find((line) => line.product.id === productId);
    this.cart.update((lines) => lines.filter((line) => line.product.id !== productId));
    return removed;
  }

  clear(): void {
    this.cart.set([]);
  }

  tax(discount: number): number {
    return calculateIgv(this.subtotal() - Number(discount || 0));
  }

  total(discount: number): number {
    const taxableBase = Math.max(0, this.subtotal() - Number(discount || 0));
    return Number((taxableBase + calculateIgv(taxableBase)).toFixed(2));
  }
}
