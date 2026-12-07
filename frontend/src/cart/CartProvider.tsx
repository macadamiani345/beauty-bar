import { useEffect, useMemo, useReducer, type ReactNode } from 'react';
import {
  cartReducer,
  getTotalPrice,
  getTotalQuantity,
  loadCart,
  saveCart,
} from './cart.ts';
import { CartContext, type CartContextValue } from './CartContext.ts';

interface CartProviderProps {
  children: ReactNode;
}

function CartProvider({ children }: CartProviderProps) {
  const [items, dispatch] = useReducer(cartReducer, undefined, loadCart);

  useEffect(() => {
    saveCart(items);
  }, [items]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalQuantity: getTotalQuantity(items),
      totalPrice: getTotalPrice(items),
      getQuantity: (id) => items.find((item) => item.id === id)?.quantity ?? 0,
      addItem: (product, quantity) => dispatch({ type: 'add', product, quantity }),
      removeItem: (id) => dispatch({ type: 'remove', id }),
      increaseItem: (id) => dispatch({ type: 'increase', id }),
      decreaseItem: (id) => dispatch({ type: 'decrease', id }),
      clearCart: () => dispatch({ type: 'clear' }),
    }),
    [items],
  );

  return <CartContext value={value}>{children}</CartContext>;
}

export default CartProvider;
