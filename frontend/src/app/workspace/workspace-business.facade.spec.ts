import type {
  Category,
  InventoryItem,
  PaymentMethod,
  Product,
  Sale,
  Seller
} from '../core/pos-api.service';
import { WorkspaceBusinessFacade, type SaleCheckout } from './workspace-business.facade';

function product(
  id = 1,
  categoriaId = 10,
  categoriaNombre: string | undefined = 'Bebidas'
): Product {
  return {
    id,
    codigo: `P-${id}`,
    nombre: `Producto ${id}`,
    precioCompra: 5,
    precioVenta: 10,
    stockMinimo: 1,
    unidadVenta: 'UNIDAD',
    categoriaId,
    categoriaNombre,
    activo: true
  };
}

function category(id: number, nombre: string, activo = true): Category {
  return { id, nombre, activo };
}

function inventoryItem(productoId: number, productoNombre: string): InventoryItem {
  return {
    productoId,
    codigo: `P-${productoId}`,
    producto: productoNombre,
    stockActual: 2,
    stockMinimo: 1,
    stockBajo: false
  };
}

function paymentMethod(
  nombre: string,
  modoReferencia: PaymentMethod['modoReferencia'] = 'NO_REQUERIDA'
): PaymentMethod {
  return { id: 1, nombre, requiereReferencia: false, modoReferencia, activo: true };
}

function sale(fechaVenta: string): Sale {
  return {
    id: 1,
    numeroComprobante: 'V-1',
    fechaVenta,
    vendedorId: 1,
    vendedor: 'Ada Luz',
    subtotal: 20,
    descuento: 0,
    impuesto: 3.6,
    total: 23.6,
    ganancia: 0,
    estado: 'COMPLETADA',
    detalles: [],
    pagos: []
  };
}

function checkout(overrides: Partial<SaleCheckout> = {}): SaleCheckout {
  const seller: Seller = {
    id: 1,
    nombres: 'Ada',
    apellidos: 'Luz',
    correo: 'ada@example.test',
    activo: true,
    creadoEn: '2026-01-01'
  };
  return {
    cart: [{ product: product(), quantity: 2 }],
    sellers: [seller],
    selectedSellerId: 1,
    paymentMethods: [paymentMethod('Yape')],
    selectedPaymentMethodId: 1,
    discount: 0,
    cashReceived: null,
    cardLastFour: '1234',
    cardType: 'Visa',
    cardOperationNumber: 'OP-1',
    paymentReference: 'REF-1',
    ...overrides
  };
}

describe('WorkspaceBusinessFacade', () => {
  const facade = new WorkspaceBusinessFacade();

  it('accepts a valid email address in business configuration', () => {
    expect(facade.validateAndNormalizeConfiguration({
      nombre: 'VendeYA',
      moneda: 'PEN',
      correo: 'hugo@example.test'
    }).error).toBeUndefined();
  });

  it.each([
    'invalid-email',
    'hugo@@example.test',
    'hugo@example.',
    'hugo @example.test',
    'x'.repeat(100_000)
  ])('rejects malformed business email addresses', (correo) => {
    expect(facade.validateAndNormalizeConfiguration({
      nombre: 'VendeYA',
      moneda: 'PEN',
      correo
    }).error).toBe('Ingresa un correo válido.');
  });

  it('validates required configuration and normalizes optional settings', () => {
    expect(facade.validateAndNormalizeConfiguration({
      nombre: '  ',
      moneda: 'PEN'
    }).error).toBe('El nombre comercial es obligatorio.');
    expect(facade.validateAndNormalizeConfiguration({
      nombre: 'VendeYA',
      moneda: 'US'
    }).error).toBe('La moneda debe usar un código de tres letras, como PEN.');

    expect(facade.validateAndNormalizeConfiguration({
      nombre: 'VendeYA',
      moneda: ' pen ',
      simboloMoneda: '  ',
      mensajePieTicket: '  gracias  ',
      tamanoPapel: ''
    }).request).toMatchObject({
      moneda: 'PEN',
      simboloMoneda: 'S/',
      mensajePieTicket: 'gracias',
      tamanoPapel: '58'
    });
  });

  it('normalizes category names, keys, and product filters', () => {
    expect(facade.normalizeCategoryName('  cuidado   personal/piel ')).toBe('Cuidado Personal/Piel');
    expect(facade.normalizeCategoryName('  ')).toBe('');
    expect(facade.normalizeCategoryName(undefined)).toBe('');
    expect(facade.categoryNormalizationKey(' Bebidas  Frías ')).toBe('bebidasfrías');
    expect(facade.filterProducts([
      product(1, 10, 'Bebidas'),
      product(2, 20, 'Limpieza')
    ], '  producto 1 ', 10).map((item) => item.id)).toEqual([1]);
    expect(facade.filterProducts([product()], '', null)).toHaveLength(1);
    expect(facade.filterProducts([product()], 'inexistente', null)).toEqual([]);
  });

  it('filters inventory with product and category fallbacks', () => {
    const inventory = [
      inventoryItem(1, 'Bebida fría'),
      inventoryItem(2, 'Producto sin catálogo')
    ];
    const products = [product(1, 10, undefined)];
    const categories = [category(10, 'Bebidas')];

    expect(facade.filterInventory(inventory, products, categories, 'bebidas', 10))
      .toEqual([inventory[0]]);
    expect(facade.filterInventory(inventory, products, categories, '', null))
      .toHaveLength(2);
    expect(facade.filterInventory(inventory, products, categories, 'otro', null))
      .toEqual([]);
  });

  it('returns unique active categories and falls back to product categories', () => {
    expect(facade.activeCategories([
      category(1, ' bebidas '),
      category(2, 'BEBIDAS'),
      category(3, 'Inactiva', false),
      category(4, '   ')
    ])).toEqual([category(1, 'Bebidas')]);

    expect(facade.inventoryCategories([], [
      product(1, 10, ' bebidas '),
      product(2, 10, 'BEBIDAS'),
      product(3, 0, 'Sin categoría'),
      product(4, 20, undefined)
    ])).toEqual([{ id: 10, nombre: 'Bebidas' }]);
    expect(facade.inventoryCategories([category(2, 'Activa')], [product()]))
      .toEqual([{ id: 2, nombre: 'Activa' }]);
  });

  it('filters sales by day, week, month, all, and ignores invalid dates', () => {
    const currentDay = sale(new Date(2026, 2, 11, 12).toISOString());
    const monday = sale(new Date(2026, 2, 9, 12).toISOString());
    const previousSunday = sale(new Date(2026, 2, 8, 12).toISOString());
    const previousMonth = sale(new Date(2026, 1, 28, 12).toISOString());
    const invalid = sale('invalid-date');
    const sales = [currentDay, monday, previousSunday, previousMonth, invalid];
    const now = new Date(2026, 2, 11, 12);

    expect(facade.filterSales(sales, 'ALL', now)).toBe(sales);
    expect(facade.filterSales(sales, 'TODAY', now)).toEqual([currentDay]);
    expect(facade.filterSales(sales, 'WEEK', now)).toEqual([currentDay, monday]);
    expect(facade.filterSales(sales, 'MONTH', now)).toEqual([currentDay, monday, previousSunday]);
  });

  it('requires a cart, active seller, and selected payment method', () => {
    const invalid = { error: 'Selecciona un vendedor, un método de pago activo y agrega productos.' };
    expect(facade.validateAndBuildSale(checkout({ cart: [] }))).toEqual(invalid);
    expect(facade.validateAndBuildSale(checkout({
      sellers: [{ ...checkout().sellers[0], activo: false }]
    }))).toEqual(invalid);
    expect(facade.validateAndBuildSale(checkout({ paymentMethods: [] }))).toEqual(invalid);
  });

  it('validates discounts, cash, card details, and required references', () => {
    const discountError = 'El descuento debe estar entre cero y el subtotal de la orden.';
    expect(facade.validateAndBuildSale(checkout({ discount: Number.NaN })).error).toBe(discountError);
    expect(facade.validateAndBuildSale(checkout({ discount: -1 })).error).toBe(discountError);
    expect(facade.validateAndBuildSale(checkout({ discount: 21 })).error).toBe(discountError);

    const cash = paymentMethod('Efectivo');
    expect(facade.validateAndBuildSale(checkout({
      paymentMethods: [cash],
      cashReceived: null
    })).error).toBe('El monto recibido debe ser igual o mayor al total de la venta.');
    expect(facade.validateAndBuildSale(checkout({
      paymentMethods: [cash],
      cashReceived: 24
    })).request?.pagos[0].monto).toBe(23.6);

    const card = paymentMethod('Tarjeta');
    expect(facade.validateAndBuildSale(checkout({
      paymentMethods: [card],
      cardLastFour: '123'
    })).error).toBe('Ingresa los últimos cuatro dígitos de la tarjeta.');
    expect(facade.validateAndBuildSale(checkout({
      paymentMethods: [card],
      cardOperationNumber: ' '
    })).error).toBe('Ingresa el número de operación de la tarjeta.');
    expect(facade.validateAndBuildSale(checkout({
      paymentMethods: [card]
    })).request?.pagos[0].referencia).toBe('Visa · **** 1234 · Operación OP-1');

    const requiredReference = paymentMethod('Transferencia', 'OBLIGATORIA');
    expect(facade.validateAndBuildSale(checkout({
      paymentMethods: [requiredReference],
      paymentReference: ' '
    })).error).toBe('El método Transferencia necesita una referencia.');
    expect(facade.validateAndBuildSale(checkout({
      paymentMethods: [requiredReference]
    })).request?.pagos[0].referencia).toBe('REF-1');
  });
});
