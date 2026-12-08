import type { User } from '../api/auth.ts';
import type { Product } from '../api/products.ts';
import type { CartItem } from '../cart/cart.ts';

export function producto(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p-1',
    name: 'Rubor líquido rosa',
    slug: 'rubor-liquido-rosa',
    description: null,
    brand: 'Rare Beauty',
    price: 36500,
    stock: 10,
    imageUrl: 'https://example.com/rubor.jpg',
    isActive: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    categories: [{ id: 1, name: 'Rubores', slug: 'rubores' }],
    ...overrides,
  };
}

export function itemDeCarrito(overrides: Partial<CartItem> = {}): CartItem {
  return {
    id: 'p-1',
    name: 'Rubor líquido rosa',
    brand: 'Rare Beauty',
    price: 36500,
    imageUrl: null,
    stock: 10,
    quantity: 1,
    ...overrides,
  };
}

export const usuarioDePrueba: User = {
  id: 'u-1',
  email: 'ana@example.com',
  firstName: 'Ana',
  lastName: 'Pérez',
  role: 'CUSTOMER',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

/** Guarda un carrito como si la persona lo hubiera armado antes. */
export function guardarCarrito(items: CartItem[]): void {
  localStorage.setItem('beautybar:cart', JSON.stringify(items));
}

/** Respuesta JSON de la API, para simular fetch. */
export function respuestaJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
