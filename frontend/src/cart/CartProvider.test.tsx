import { render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Swal, { type SweetAlertResult } from 'sweetalert2';
import { describe, expect, it, vi } from 'vitest';
import { guardarCarrito, itemDeCarrito, producto } from '../test/fixtures.ts';
import CartProvider from './CartProvider.tsx';
import { useCart } from './useCart.ts';

/** Muestra el estado del carrito y botones para cada acción. */
function CarritoDePrueba() {
  const carrito = useCart();
  const rubor = producto();

  return (
    <div>
      <p>Cantidad: {carrito.totalCantidad}</p>
      <p>Total: {carrito.totalPrecio}</p>
      <p>Rubor en carrito: {carrito.cantidadEnCarrito(rubor.id)}</p>
      <button onClick={() => carrito.agregarProducto(rubor, 2)}>Agregar</button>
      <button onClick={() => carrito.aumentarCantidad(rubor.id)}>Más</button>
      <button onClick={() => carrito.disminuirCantidad(rubor.id)}>Menos</button>
      <button onClick={() => carrito.eliminarProducto(rubor.id)}>
        Eliminar
      </button>
      <button onClick={carrito.vaciarCarrito}>Vaciar</button>
      <button onClick={carrito.limpiarCarrito}>Limpiar</button>
    </div>
  );
}

function renderCarrito() {
  render(
    <CartProvider>
      <CarritoDePrueba />
    </CartProvider>,
  );
  return userEvent.setup();
}

const guardado = () =>
  JSON.parse(localStorage.getItem('beautybar:cart') ?? 'null') as unknown;

describe('CartProvider', () => {
  it('empieza vacío', () => {
    renderCarrito();

    expect(screen.getByText('Cantidad: 0')).toBeInTheDocument();
    expect(screen.getByText('Total: 0')).toBeInTheDocument();
  });

  it('agrega productos, actualiza los totales y avisa con un toast', async () => {
    const user = renderCarrito();

    await user.click(screen.getByRole('button', { name: 'Agregar' }));

    expect(screen.getByText('Cantidad: 2')).toBeInTheDocument();
    expect(screen.getByText('Total: 73000')).toBeInTheDocument();
    expect(screen.getByText('Rubor en carrito: 2')).toBeInTheDocument();
    expect(Swal.fire).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Rubor líquido rosa añadido' }),
    );
  });

  it('guarda el carrito en localStorage', async () => {
    const user = renderCarrito();

    await user.click(screen.getByRole('button', { name: 'Agregar' }));

    expect(guardado()).toEqual([
      expect.objectContaining({ id: 'p-1', quantity: 2 }),
    ]);
  });

  it('recupera el carrito guardado al cargar la página', () => {
    guardarCarrito([itemDeCarrito({ quantity: 3 })]);
    renderCarrito();

    expect(screen.getByText('Cantidad: 3')).toBeInTheDocument();
  });

  it('aumenta, disminuye y avisa cuando el producto sale del carrito', async () => {
    guardarCarrito([itemDeCarrito({ quantity: 1 })]);
    const user = renderCarrito();

    await user.click(screen.getByRole('button', { name: 'Más' }));
    expect(screen.getByText('Cantidad: 2')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Menos' }));
    await user.click(screen.getByRole('button', { name: 'Menos' }));
    expect(screen.getByText('Cantidad: 0')).toBeInTheDocument();
    expect(Swal.fire).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Producto eliminado' }),
    );
  });

  it('elimina un producto', async () => {
    guardarCarrito([itemDeCarrito({ quantity: 4 })]);
    const user = renderCarrito();

    await user.click(screen.getByRole('button', { name: 'Eliminar' }));

    expect(screen.getByText('Cantidad: 0')).toBeInTheDocument();
    expect(guardado()).toEqual([]);
  });

  it('vaciar pide confirmación y no vacía si se cancela', async () => {
    guardarCarrito([itemDeCarrito({ quantity: 2 })]);
    const user = renderCarrito();

    await user.click(screen.getByRole('button', { name: 'Vaciar' }));

    expect(Swal.fire).toHaveBeenCalledWith(
      expect.objectContaining({ title: '¿Estás seguro?' }),
    );
    expect(screen.getByText('Cantidad: 2')).toBeInTheDocument();
  });

  it('vaciar con confirmación deja el carrito vacío', async () => {
    vi.mocked(Swal.fire).mockResolvedValueOnce({
      isConfirmed: true,
    } as SweetAlertResult);
    guardarCarrito([itemDeCarrito({ quantity: 2 })]);
    const user = renderCarrito();

    await user.click(screen.getByRole('button', { name: 'Vaciar' }));

    expect(await screen.findByText('Cantidad: 0')).toBeInTheDocument();
  });

  it('limpiar vacía sin preguntar (pedido ya pagado)', async () => {
    guardarCarrito([itemDeCarrito({ quantity: 2 })]);
    const user = renderCarrito();

    await user.click(screen.getByRole('button', { name: 'Limpiar' }));

    expect(screen.getByText('Cantidad: 0')).toBeInTheDocument();
    expect(Swal.fire).not.toHaveBeenCalled();
  });

  it('useCart fuera del provider da un error claro', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => renderHook(() => useCart())).toThrow(
      'useCart tiene que usarse dentro de <CartProvider>',
    );
  });
});
