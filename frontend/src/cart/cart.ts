import type { Product } from '../api/products.ts';

/**
 * Copia de los datos del producto al momento de agregarlo. El precio es solo
 * una vista previa: el total real lo calcula el backend al crear la orden.
 */
export interface CartItem {
  id: string;
  name: string;
  brand: string | null;
  price: number;
  imageUrl: string | null;
  stock: number;
  quantity: number;
}

export type CartAction =
  | { type: 'add'; product: Product; quantity: number }
  | { type: 'remove'; id: string }
  | { type: 'increase'; id: string }
  | { type: 'decrease'; id: string }
  | { type: 'clear' };

function clampQuantity(quantity: number, stock: number): number {
  return Math.max(0, Math.min(quantity, stock));
}

export function cartReducer(items: CartItem[], action: CartAction): CartItem[] {
  switch (action.type) {
    case 'add': {
      const { product, quantity } = action;
      const existing = items.find((item) => item.id === product.id);
      const newQuantity = clampQuantity(
        (existing?.quantity ?? 0) + quantity,
        product.stock,
      );
      if (newQuantity === 0) {
        return items;
      }
      // Se actualizan precio y stock con los datos más recientes del producto.
      const item: CartItem = {
        id: product.id,
        name: product.name,
        brand: product.brand,
        price: product.price,
        imageUrl: product.imageUrl,
        stock: product.stock,
        quantity: newQuantity,
      };
      return existing
        ? items.map((i) => (i.id === product.id ? item : i))
        : [...items, item];
    }
    case 'remove':
      return items.filter((item) => item.id !== action.id);
    case 'increase':
      return items.map((item) =>
        item.id === action.id
          ? { ...item, quantity: clampQuantity(item.quantity + 1, item.stock) }
          : item,
      );
    case 'decrease':
      // Al bajar de 1 el producto sale del carrito.
      return items
        .map((item) =>
          item.id === action.id
            ? { ...item, quantity: item.quantity - 1 }
            : item,
        )
        .filter((item) => item.quantity > 0);
    case 'clear':
      // Si ya está vacío se devuelve el mismo array: así no hay un render (ni
      // efectos que dependan del carrito) por un cambio que no cambió nada.
      return items.length === 0 ? items : [];
  }
}

export function getTotalQuantity(items: CartItem[]): number {
  return items.reduce((total, item) => total + item.quantity, 0);
}

/** Suma en centavos para no acumular errores de punto flotante. */
export function getTotalPrice(items: CartItem[]): number {
  const cents = items.reduce(
    (total, item) => total + Math.round(item.price * 100) * item.quantity,
    0,
  );
  return cents / 100;
}

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.price === 'number' &&
    typeof item.stock === 'number' &&
    Number.isInteger(item.quantity) &&
    (item.quantity as number) > 0
  );
}

const STORAGE_KEY = 'beautybar:cart';

/** Lee el carrito guardado; si está corrupto o es de otra versión, lo ignora. */
export function loadCart(): CartItem[] {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? '[]',
    );
    return Array.isArray(parsed) ? parsed.filter(isCartItem) : [];
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Sin localStorage (modo privado, cuota llena) el carrito sigue
    // funcionando, solo que no sobrevive a una recarga.
  }
}
