import { expect, test, type Page } from '@playwright/test';
import { simularPago, URL_PAGO } from './mercado-pago.ts';

/** En celular el menú está dentro del botón ☰. */
async function irAProductos(page: Page) {
  const menu = page.getByRole('button', { name: /menú/i });
  if (await menu.isVisible()) {
    await menu.click();
  }
  await page
    .getByRole('navigation', { name: 'Navegación principal' })
    .getByRole('link', { name: 'Productos' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Nuestros Productos' }),
  ).toBeVisible();
}

/**
 * Abre el primer producto con stock y agrega `cantidad` unidades. Devuelve
 * su nombre y su id.
 */
async function agregarPrimerProducto(page: Page, cantidad: number) {
  await irAProductos(page);
  const tarjeta = page
    .locator('.item')
    .filter({ has: page.getByRole('button', { name: 'Agregar al Carrito' }) })
    .first();
  const nombre = (await tarjeta.locator('.nombre').innerText()).trim();
  await tarjeta.getByRole('link', { name: nombre }).last().click();

  await expect(
    page.getByRole('heading', { level: 1, name: nombre }),
  ).toBeVisible();
  const id = new URL(page.url()).pathname.split('/').pop() ?? '';
  for (let i = 1; i < cantidad; i++) {
    await page.getByRole('button', { name: 'Aumentar cantidad' }).click();
  }
  await page.getByRole('button', { name: 'Agregar al Carrito' }).click();
  await expect(page.getByText('✓ Producto agregado al carrito')).toBeVisible();
  return { nombre, id };
}

async function completarDatos(page: Page) {
  await page.getByLabel('Nombre y apellido').fill('Ana Pérez');
  await page.getByLabel('Email').fill('ana@example.com');
  await page.getByLabel(/Teléfono/).fill('+54 9 261 555-1234');
}

const carrito = (page: Page) => page.getByRole('link', { name: /^Carrito,/ });

test('compra completa: ver producto, agregar al carrito, checkout y pago aprobado', async ({
  page,
}) => {
  const pedido = await simularPago(page);
  await page.goto('/');

  // 1. Ver el producto y agregarlo al carrito
  const { nombre, id } = await agregarPrimerProducto(page, 2);
  await expect(carrito(page)).toHaveAccessibleName('Carrito, 2 productos');

  // 2. Revisar el carrito
  await page.getByRole('link', { name: 'Ir al Carrito' }).click();
  await expect(
    page.getByRole('button', { name: `Quitar ${nombre} del carrito` }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Ir al Checkout' }).click();

  // 3. Checkout como invitado
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
  await expect(page.getByText(`${nombre} x 2`)).toBeVisible();
  await expect(page.getByText(/Estás comprando como invitado/)).toBeVisible();
  await completarDatos(page);
  await page.getByRole('button', { name: 'Pagar con Mercado Pago' }).click();

  // 4. Se crea la orden solo con productos y cantidades, y se va a pagar
  await expect(page).toHaveURL(new RegExp(`^${URL_PAGO}`));
  expect(pedido.enviado).toEqual({
    items: [{ productId: id, quantity: 2 }],
    buyerName: 'Ana Pérez',
    buyerEmail: 'ana@example.com',
    buyerPhone: '+54 9 261 555-1234',
  });

  // 5. Pago aprobado: confirmación y carrito vacío
  await page.getByRole('link', { name: 'Pagar' }).click();
  await expect(
    page.getByRole('heading', { name: '¡Gracias por tu compra!' }),
  ).toBeVisible();
  await expect(page.getByText('Mercado Pago aprobó tu pago.')).toBeVisible();
  await expect(page.getByText(pedido.id)).toBeVisible();
  const total = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    // Igual que formatPrice: sin decimales cuando son cero.
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(pedido.total);
  await expect(page.getByText(`Total: ${total}`)).toBeVisible();
  await expect(carrito(page)).toHaveAccessibleName('Carrito, 0 productos');
  await expect(
    page.getByRole('link', { name: 'Seguir comprando' }),
  ).toBeVisible();
});

test('pago rechazado: el carrito se conserva y se puede reintentar', async ({
  page,
}) => {
  await simularPago(page);
  await page.goto('/');
  const { nombre } = await agregarPrimerProducto(page, 1);

  await page.goto('/checkout');
  await completarDatos(page);
  await page.getByRole('button', { name: 'Pagar con Mercado Pago' }).click();
  await page.getByRole('link', { name: 'Rechazar el pago' }).click();

  await expect(
    page.getByRole('heading', { name: 'El pago fue rechazado' }),
  ).toBeVisible();
  await expect(carrito(page)).toHaveAccessibleName('Carrito, 1 producto');

  await page.getByRole('link', { name: 'Intentar de nuevo' }).click();
  await expect(page.getByText(`${nombre} x 1`)).toBeVisible();
});

test('sin stock suficiente: explica el problema y lleva al carrito', async ({
  page,
}) => {
  await simularPago(page, {
    error: { status: 409, message: 'No hay stock suficiente para el pedido' },
  });
  await page.goto('/');
  await agregarPrimerProducto(page, 1);

  await page.goto('/checkout');
  await completarDatos(page);
  await page.getByRole('button', { name: 'Pagar con Mercado Pago' }).click();

  await expect(page.getByRole('alert')).toContainText(
    'No hay stock suficiente para el pedido',
  );
  await page
    .getByRole('link', { name: 'Ajustá las cantidades en el carrito' })
    .click();
  await expect(page).toHaveURL(/\/carrito$/);
});
