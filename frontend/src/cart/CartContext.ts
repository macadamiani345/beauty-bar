import { createContext } from 'react';
import type { Product } from '../api/products.ts';
import type { CartItem } from './cart.ts';

export interface CartContextValue {
  carrito: CartItem[];
  totalCantidad: number;
  totalPrecio: number;
  /** Cantidad de un producto que ya está en el carrito (0 si no está). */
  cantidadEnCarrito: (id: string) => number;
  agregarProducto: (product: Product, cantidad: number) => void;
  eliminarProducto: (id: string) => void;
  aumentarCantidad: (id: string) => void;
  disminuirCantidad: (id: string) => void;
  /** Pide confirmación antes de vaciar. */
  vaciarCarrito: () => void;
  /** Vacía sin preguntar: se usa cuando el pedido ya se pagó. */
  limpiarCarrito: () => void;
}

export const CartContext = createContext<CartContextValue | null>(null);
