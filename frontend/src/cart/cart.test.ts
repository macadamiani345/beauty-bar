import { describe, expect, it } from 'vitest';
import { itemDeCarrito, producto } from '../test/fixtures.ts';
import {
  cartReducer,
  getTotalPrice,
  getTotalQuantity,
  loadCart,
  saveCart,
} from './cart.ts';

describe('cartReducer', () => {
  it('agrega un producto nuevo con los datos del producto', () => {
    const items = cartReducer([], {
      type: 'add',
      product: producto(),
      quantity: 2,
    });

    expect(items).toEqual([
      itemDeCarrito({ imageUrl: 'https://example.com/rubor.jpg', quantity: 2 }),
    ]);
  });

  it('suma la cantidad si el producto ya está y actualiza precio y stock', () => {
    const items = cartReducer([itemDeCarrito({ quantity: 2 })], {
      type: 'add',
      product: producto({ price: 40000, stock: 8 }),
      quantity: 3,
    });

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ quantity: 5, price: 40000, stock: 8 });
  });

  it('nunca supera el stock disponible', () => {
    const items = cartReducer([itemDeCarrito({ quantity: 9 })], {
      type: 'add',
      product: producto({ stock: 10 }),
      quantity: 5,
    });

    expect(items[0].quantity).toBe(10);
  });

  it('no agrega un producto sin stock', () => {
    const antes = [itemDeCarrito({ id: 'otro' })];
    const items = cartReducer(antes, {
      type: 'add',
      product: producto({ stock: 0 }),
      quantity: 1,
    });

    expect(items).toBe(antes);
  });

  it('aumenta de a uno hasta el stock', () => {
    let items = [itemDeCarrito({ quantity: 1, stock: 2 })];
    items = cartReducer(items, { type: 'increase', id: 'p-1' });
    items = cartReducer(items, { type: 'increase', id: 'p-1' });

    expect(items[0].quantity).toBe(2);
  });

  it('al disminuir desde 1 el producto sale del carrito', () => {
    let items = [itemDeCarrito({ quantity: 2 })];
    items = cartReducer(items, { type: 'decrease', id: 'p-1' });
    expect(items[0].quantity).toBe(1);

    items = cartReducer(items, { type: 'decrease', id: 'p-1' });
    expect(items).toEqual([]);
  });

  it('elimina solo el producto indicado', () => {
    const items = cartReducer(
      [itemDeCarrito({ id: 'a' }), itemDeCarrito({ id: 'b' })],
      { type: 'remove', id: 'a' },
    );

    expect(items.map((i) => i.id)).toEqual(['b']);
  });

  it('vaciar un carrito vacío devuelve el mismo array (sin render extra)', () => {
    const vacio: never[] = [];
    expect(cartReducer(vacio, { type: 'clear' })).toBe(vacio);
    expect(cartReducer([itemDeCarrito()], { type: 'clear' })).toEqual([]);
  });
});

describe('totales', () => {
  it('suma las cantidades', () => {
    expect(
      getTotalQuantity([
        itemDeCarrito({ id: 'a', quantity: 2 }),
        itemDeCarrito({ id: 'b', quantity: 3 }),
      ]),
    ).toBe(5);
  });

  it('suma los precios sin errores de punto flotante', () => {
    // 0.1 + 0.2 en punto flotante da 0.30000000000000004.
    expect(
      getTotalPrice([
        itemDeCarrito({ id: 'a', price: 0.1 }),
        itemDeCarrito({ id: 'b', price: 0.2 }),
      ]),
    ).toBe(0.3);
    expect(getTotalPrice([itemDeCarrito({ price: 19.99, quantity: 3 })])).toBe(
      59.97,
    );
  });
});

describe('persistencia', () => {
  it('guarda y recupera el carrito', () => {
    const items = [itemDeCarrito({ quantity: 2 })];
    saveCart(items);

    expect(loadCart()).toEqual(items);
  });

  it('ignora un carrito guardado corrupto', () => {
    localStorage.setItem('beautybar:cart', '{no es json');
    expect(loadCart()).toEqual([]);

    localStorage.setItem('beautybar:cart', '{"id": 1}');
    expect(loadCart()).toEqual([]);
  });

  it('descarta los items inválidos y conserva los válidos', () => {
    localStorage.setItem(
      'beautybar:cart',
      JSON.stringify([
        itemDeCarrito({ id: 'ok' }),
        { ...itemDeCarrito({ id: 'cero' }), quantity: 0 },
        { id: 'sin-precio', name: 'X', stock: 1, quantity: 1 },
        null,
      ]),
    );

    expect(loadCart().map((i) => i.id)).toEqual(['ok']);
  });
});
