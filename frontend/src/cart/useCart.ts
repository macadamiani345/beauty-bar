import { use } from 'react';
import { CartContext, type CartContextValue } from './CartContext.ts';

export function useCart(): CartContextValue {
  const context = use(CartContext);
  if (!context) {
    throw new Error('useCart tiene que usarse dentro de <CartProvider>');
  }
  return context;
}
