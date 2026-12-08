import type { Page } from '@playwright/test';

/** Página de pago simulada (en lugar de la de Mercado Pago). */
export const URL_PAGO = 'https://www.mercadopago.test/checkout';

const API = `http://localhost:${process.env.E2E_API_PORT ?? '3000'}`;
const WEB = `http://localhost:${process.env.E2E_WEB_PORT ?? '5173'}`;

interface ItemPedido {
  productId: string;
  quantity: number;
}

export interface PedidoSimulado {
  /** Id de la orden simulada (el que vuelve en external_reference). */
  id: string;
  /** Total calculado con los precios de la base. */
  total: number;
  /** Lo que el frontend mandó a POST /orders. */
  enviado: { items: ItemPedido[]; [campo: string]: unknown } | null;
}

/**
 * Reemplaza la creación de la orden y la página de Mercado Pago:
 * - POST /api/orders responde como el backend, con el total calculado con los
 *   precios reales de la base (o con el error que se pida).
 * - La página de pago tiene dos botones que vuelven a la tienda con el
 *   resultado, igual que las back_urls de Mercado Pago.
 */
export async function simularPago(
  page: Page,
  opciones: { error?: { status: number; message: string } } = {},
): Promise<PedidoSimulado> {
  const id = crypto.randomUUID();
  const pedido: PedidoSimulado = { id, total: 0, enviado: null };

  await page.route('**/api/orders', async (route) => {
    if (route.request().method() !== 'POST') {
      return route.fallback();
    }
    pedido.enviado = route
      .request()
      .postDataJSON() as PedidoSimulado['enviado'];
    if (opciones.error) {
      return route.fulfill({
        status: opciones.error.status,
        json: { statusCode: opciones.error.status, ...opciones.error },
      });
    }

    let total = 0;
    for (const item of pedido.enviado?.items ?? []) {
      const producto = (await (
        await page.request.get(`${API}/products/${item.productId}`)
      ).json()) as { price: number };
      total += producto.price * item.quantity;
    }
    pedido.total = total;
    return route.fulfill({
      status: 201,
      json: {
        id,
        status: 'PENDING',
        total,
        buyerName: 'Comprador',
        buyerEmail: 'comprador@example.com',
        buyerPhone: null,
        createdAt: new Date().toISOString(),
        items: [],
        paymentUrl: `${URL_PAGO}?pref=${id}`,
      },
    });
  });

  await page.route(`${URL_PAGO}**`, (route) => {
    const volver = (status: string) =>
      `${WEB}/checkout/resultado?collection_status=${status}&status=${status}&external_reference=${id}&payment_id=123456`;
    return route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html lang="es"><meta charset="utf-8"><title>Mercado Pago (simulado)</title>
        <body style="font-family:sans-serif;text-align:center;padding:40px">
          <h1>Mercado Pago (simulado)</h1>
          <a href="${volver('approved')}">Pagar</a> ·
          <a href="${volver('rejected')}">Rechazar el pago</a>
        </body></html>`,
    });
  });

  return pedido;
}
