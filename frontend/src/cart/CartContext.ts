import { createContext } from 'react';
import type { Product } from '../api/products.ts';
import type { CartItem } from './cart.ts';

export interface CartContextValue {
  items: CartItem[];
  totalQuantity: number;
  totalPrice: number;
  /** Cantidad de un producto que ya está en el carrito (0 si no está). */
  getQuantity: (id: string) => number;
  addItem: (product: Product, quantity: number) => void;
  removeItem: (id: string) => void;
  increaseItem: (id: string) => void;
  decreaseItem: (id: string) => void;
  clearCart: () => void;
}

export const CartContext = createContext<CartContextValue | null>(null);
