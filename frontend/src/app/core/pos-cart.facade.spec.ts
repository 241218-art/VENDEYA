import type { Product } from './pos-api.service';
import { PosCartFacade } from './pos-cart.facade';

function product(id: number, precioVenta: number): Product {
  return {
    id,
    categoriaId: 1,
    codigo: `P-${id}`,
    nombre: `Producto ${id}`,
    precioCompra: 1,
    precioVenta,
    stockMinimo: 0,
    unidadVenta: 'UNIDAD',
    activo: true
  };
}

describe('PosCartFacade', () => {
  it('adds product quantities and calculates the order amounts', () => {
    const cart = new PosCartFacade();
    const item = product(2, 3.5);

    expect(cart.addProduct(item, 3)).toBe(true);
    expect(cart.addProduct(item, 3)).toBe(true);
    expect(cart.itemCount()).toBe(2);
    expect(cart.subtotal()).toBe(7);
    expect(cart.tax(2)).toBe(0.9);
    expect(cart.total(2)).toBe(5.9);
  });

  it('does not add beyond available stock and clears removed items', () => {
    const cart = new PosCartFacade();
    const item = product(4, 12);

    expect(cart.addProduct(item, 1)).toBe(true);
    expect(cart.addProduct(item, 1)).toBe(false);
    expect(cart.removeProduct(item.id)?.product).toBe(item);
    expect(cart.cart()).toEqual([]);
  });

  it('updates quantities and clears the cart', () => {
    const cart = new PosCartFacade();
    const item = product(6, 2);
    cart.addProduct(item, 4);

    cart.setQuantity(item.id, 3);

    expect(cart.subtotal()).toBe(6);
    cart.clear();
    expect(cart.itemCount()).toBe(0);
  });

  it('supports decimal kilogram quantities without changing the unit price', () => {
    const cart = new PosCartFacade();
    const item = { ...product(7, 3.5), unidadVenta: 'KILOGRAMO' as const };

    expect(cart.addProduct(item, 5)).toBe(true);
    cart.setQuantity(item.id, 1.25);

    expect(cart.cart()[0].quantity).toBe(1.25);
    expect(cart.subtotal()).toBe(4.38);
  });
});
