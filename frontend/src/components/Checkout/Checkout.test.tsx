import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client.ts';
import type { CreatedOrder } from '../../api/orders.ts';
import {
  guardarCarrito,
  itemDeCarrito,
  respuestaJson,
  usuarioDePrueba,
} from '../../test/fixtures.ts';
import { renderConProviders } from '../../test/render.tsx';
import { redirigir } from '../../utils/redirigir.ts';
import Checkout from './Checkout.tsx';

vi.mock('../../utils/redirigir.ts', () => ({ redirigir: vi.fn() }));

const ordenCreada: CreatedOrder = {
  id: '3f1c2a9e-8b7d-4c51-9a3e-2f6d1b0c7e45',
  status: 'PENDING',
  total: 118000,
  buyerName: 'Ana Pérez',
  buyerEmail: 'ana@example.com',
  buyerPhone: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  items: [],
  paymentUrl: 'https://www.mercadopago.com.ar/checkout/v1/redirect?pref=1',
};

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  guardarCarrito([
    itemDeCarrito({ quantity: 2 }),
    itemDeCarrito({
      id: 'p-2',
      name: 'Base líquida mate',
      price: 45000,
      quantity: 1,
    }),
  ]);
});

/** Cuerpo JSON de la primera llamada a la API. */
const cuerpoEnviado = () =>
  JSON.parse(fetchMock.mock.calls[0][1]?.body as string) as unknown;

async function completarYPagar(telefono = '') {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Nombre y apellido'), 'Ana Pérez');
  await user.type(screen.getByLabelText('Email'), 'ana@example.com');
  if (telefono) {
    await user.type(screen.getByLabelText(/Teléfono/), telefono);
  }
  await user.click(
    screen.getByRole('button', { name: 'Pagar con Mercado Pago' }),
  );
  return user;
}

describe('Checkout', () => {
  it('con el carrito vacío invita a ir a la tienda', () => {
    localStorage.clear();
    renderConProviders(<Checkout />);

    expect(screen.getByText('Tu carrito está vacío.')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Ir a la tienda' }),
    ).toHaveAttribute('href', '/productos');
  });

  it('muestra el resumen con cada producto y el total', () => {
    renderConProviders(<Checkout />);

    expect(screen.getByText('Rubor líquido rosa x 2')).toBeInTheDocument();
    expect(screen.getByText('Base líquida mate x 1')).toBeInTheDocument();
    expect(
      screen.getByText((_, el) => el?.className === 'total').textContent,
    ).toMatch(/Total: \$\s118\.000/);
  });

  it('como invitado avisa y ofrece iniciar sesión', () => {
    renderConProviders(<Checkout />);

    expect(
      screen.getByText(/Estás comprando como invitado/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Iniciá sesión' })).toHaveAttribute(
      'href',
      '/ingresar',
    );
  });

  it('con sesión completa nombre y email y no muestra el aviso', () => {
    renderConProviders(<Checkout />, { usuario: usuarioDePrueba });

    expect(screen.getByLabelText('Nombre y apellido')).toHaveValue('Ana Pérez');
    expect(screen.getByLabelText('Email')).toHaveValue('ana@example.com');
    expect(screen.queryByText(/como invitado/)).not.toBeInTheDocument();
  });

  it('rechaza un teléfono inválido sin llamar a la API', async () => {
    renderConProviders(<Checkout />);

    await completarYPagar('11-ABCD');

    expect(screen.getByRole('alert')).toHaveTextContent(
      'El teléfono solo puede tener números',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('crea la orden solo con productos y cantidades y redirige a Mercado Pago', async () => {
    fetchMock.mockResolvedValue(respuestaJson(ordenCreada, 201));
    renderConProviders(<Checkout />);

    await completarYPagar('+54 9 261 555-1234');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/orders');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST' });
    // Nunca se manda un precio ni un total: los calcula el backend.
    expect(cuerpoEnviado()).toEqual({
      items: [
        { productId: 'p-1', quantity: 2 },
        { productId: 'p-2', quantity: 1 },
      ],
      buyerName: 'Ana Pérez',
      buyerEmail: 'ana@example.com',
      buyerPhone: '+54 9 261 555-1234',
    });
    expect(redirigir).toHaveBeenCalledWith(ordenCreada.paymentUrl);
    expect(
      screen.getByRole('button', { name: 'Redirigiendo a Mercado Pago...' }),
    ).toBeDisabled();
    // Se guarda el pedido para la página de resultado del pago.
    expect(
      JSON.parse(sessionStorage.getItem('beautybar:ultimo-pedido') ?? 'null'),
    ).toEqual({ id: ordenCreada.id, total: 118000 });
    // El carrito se conserva hasta que vuelve con el pago hecho.
    expect(localStorage.getItem('beautybar:cart')).toContain('p-1');
  });

  it('sin teléfono no manda el campo', async () => {
    fetchMock.mockResolvedValue(respuestaJson(ordenCreada, 201));
    renderConProviders(<Checkout />);

    await completarYPagar();

    expect(cuerpoEnviado()).not.toHaveProperty('buyerPhone');
  });

  it('con sesión crea la orden con el token del usuario', async () => {
    const fetchConSesion = vi.fn().mockResolvedValue(ordenCreada);
    const user = userEvent.setup();
    renderConProviders(<Checkout />, {
      usuario: usuarioDePrueba,
      fetchConSesion,
    });

    await user.click(
      screen.getByRole('button', { name: 'Pagar con Mercado Pago' }),
    );

    expect(fetchConSesion).toHaveBeenCalledWith(
      '/orders',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(redirigir).toHaveBeenCalledWith(ordenCreada.paymentUrl);
  });

  it('un doble clic crea un solo pedido', async () => {
    let responder: (r: Response) => void = () => {};
    fetchMock.mockReturnValue(new Promise((r) => (responder = r)));
    renderConProviders(<Checkout />);

    const user = await completarYPagar();
    await user.click(screen.getByRole('button', { name: 'Procesando...' }));
    responder(respuestaJson(ordenCreada, 201));

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sin stock suficiente (409) explica el problema y lleva al carrito', async () => {
    fetchMock.mockResolvedValue(
      respuestaJson(
        { message: 'No hay stock suficiente de Rubor líquido rosa' },
        409,
      ),
    );
    renderConProviders(<Checkout />);

    await completarYPagar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No hay stock suficiente de Rubor líquido rosa',
    );
    expect(
      screen.getByRole('link', { name: 'Ajustá las cantidades en el carrito' }),
    ).toHaveAttribute('href', '/carrito');
    expect(redirigir).not.toHaveBeenCalled();
    // Se puede volver a intentar.
    expect(
      screen.getByRole('button', { name: 'Pagar con Mercado Pago' }),
    ).toBeEnabled();
  });

  it('si Mercado Pago no responde (503) muestra el mensaje del backend', async () => {
    fetchMock.mockResolvedValue(
      respuestaJson(
        { message: 'No se pudo iniciar el pago. Probá de nuevo más tarde.' },
        503,
      ),
    );
    renderConProviders(<Checkout />);

    await completarYPagar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo iniciar el pago. Probá de nuevo más tarde.',
    );
  });

  it('sin conexión con el servidor lo dice', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    renderConProviders(<Checkout />);

    await completarYPagar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No hay conexión con el servidor',
    );
  });

  it('no redirige a una página de pago que no sea https', async () => {
    fetchMock.mockResolvedValue(
      respuestaJson({ ...ordenCreada, paymentUrl: 'http://pago.example' }, 201),
    );
    renderConProviders(<Checkout />);

    await completarYPagar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo abrir la página de pago',
    );
    expect(redirigir).not.toHaveBeenCalled();
  });

  it('con la sesión vencida muestra el aviso', async () => {
    const fetchConSesion = vi
      .fn()
      .mockRejectedValue(
        new ApiError(401, 'Tu sesión venció. Volvé a iniciar sesión.'),
      );
    const user = userEvent.setup();
    renderConProviders(<Checkout />, {
      usuario: usuarioDePrueba,
      fetchConSesion,
    });

    await user.click(
      screen.getByRole('button', { name: 'Pagar con Mercado Pago' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tu sesión venció. Volvé a iniciar sesión.',
    );
  });
});
