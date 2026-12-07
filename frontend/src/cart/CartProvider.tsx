import { useEffect, useMemo, useReducer, type ReactNode } from 'react';
import Swal from 'sweetalert2';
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

function toast(icon: 'success' | 'info', title: string, timer: number) {
  void Swal.fire({
    toast: true,
    position: 'top-end',
    icon,
    title,
    showConfirmButton: false,
    timer,
  });
}

function CartProvider({ children }: CartProviderProps) {
  const [carrito, dispatch] = useReducer(cartReducer, undefined, loadCart);

  useEffect(() => {
    saveCart(carrito);
  }, [carrito]);

  const value = useMemo<CartContextValue>(
    () => ({
      carrito,
      totalCantidad: getTotalQuantity(carrito),
      totalPrecio: getTotalPrice(carrito),
      cantidadEnCarrito: (id) =>
        carrito.find((item) => item.id === id)?.quantity ?? 0,
      agregarProducto: (product, cantidad) => {
        dispatch({ type: 'add', product, quantity: cantidad });
        toast('success', `${product.name} añadido`, 1500);
      },
      eliminarProducto: (id) => {
        dispatch({ type: 'remove', id });
        toast('info', 'Producto eliminado', 1000);
      },
      aumentarCantidad: (id) => dispatch({ type: 'increase', id }),
      disminuirCantidad: (id) => {
        const item = carrito.find((p) => p.id === id);
        dispatch({ type: 'decrease', id });
        if (item?.quantity === 1) {
          toast('info', 'Producto eliminado', 1000);
        }
      },
      limpiarCarrito: () => dispatch({ type: 'clear' }),
      vaciarCarrito: () => {
        void Swal.fire({
          title: '¿Estás seguro?',
          text: '¡Se eliminarán todos los artículos!',
          icon: 'warning',
          showCancelButton: true,
          confirmButtonColor: '#d33',
          cancelButtonColor: '#3085d6',
          confirmButtonText: 'Sí, vaciar',
          cancelButtonText: 'Cancelar',
        }).then((result) => {
          if (result.isConfirmed) {
            dispatch({ type: 'clear' });
            void Swal.fire('¡Vaciado!', 'Tu carrito está vacío.', 'success');
          }
        });
      },
    }),
    [carrito],
  );

  return <CartContext value={value}>{children}</CartContext>;
}

export default CartProvider;
