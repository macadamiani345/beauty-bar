import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Auditoría automática de accesibilidad (WCAG 2.1 A y AA) con axe-core, el
 * mismo motor que usa Lighthouse. No reemplaza la revisión manual (lector de
 * pantalla, teclado), pero detecta contraste insuficiente, imágenes sin alt,
 * campos sin label, títulos mal ordenados, etc.
 */
// Sin animaciones: así axe mide los colores finales y no un estado intermedio.
test.use({ reducedMotion: 'reduce' });

async function auditar(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
    // Los mapas y videos embebidos son de Google y YouTube: no los controlamos.
    .exclude('iframe')
    .analyze();
  return violations.map((v) => ({
    regla: v.id,
    impacto: v.impact,
    descripcion: v.help,
    elementos: v.nodes.map((n) => n.target.join(' ')).slice(0, 5),
  }));
}

async function agregarAlCarrito(page: Page) {
  await page.goto('/productos');
  await page
    .getByRole('button', { name: 'Agregar al Carrito' })
    .first()
    .click();
}

const paginas: [string, (page: Page) => Promise<void>][] = [
  ['inicio', (page) => page.goto('/').then(() => undefined)],
  ['productos', (page) => page.goto('/productos').then(() => undefined)],
  [
    'categoría',
    (page) => page.goto('/categoria/rubores').then(() => undefined),
  ],
  [
    'detalle',
    async (page) => {
      await page.goto('/productos');
      await page.locator('.item .nombre a').first().click();
      // El listado sigue en pantalla mientras carga el detalle: se espera a
      // que quede un solo botón (el del producto) y no los del listado.
      await expect(
        page.getByRole('button', { name: 'Agregar al Carrito' }),
      ).toHaveCount(1);
    },
  ],
  [
    'carrito',
    async (page) => {
      await agregarAlCarrito(page);
      await page.goto('/carrito');
    },
  ],
  [
    'checkout',
    async (page) => {
      await agregarAlCarrito(page);
      await page.goto('/checkout');
    },
  ],
  [
    'resultado del pago',
    (page) =>
      page.goto('/checkout/resultado?status=rejected').then(() => undefined),
  ],
  ['iniciar sesión', (page) => page.goto('/ingresar').then(() => undefined)],
  ['crear cuenta', (page) => page.goto('/registro').then(() => undefined)],
  ['tienda', (page) => page.goto('/tienda').then(() => undefined)],
  ['tutoriales', (page) => page.goto('/tutoriales').then(() => undefined)],
  ['conocé Beauty Bar', (page) => page.goto('/conoce').then(() => undefined)],
  ['404', (page) => page.goto('/no-existe').then(() => undefined)],
];

for (const [nombre, abrir] of paginas) {
  test(`${nombre}: sin problemas de accesibilidad`, async ({ page }) => {
    await abrir(page);
    // Espera a que carguen los datos de la API (sin spinners de carga).
    await expect(page.getByText(/^Cargando/)).toHaveCount(0);
    expect(await auditar(page)).toEqual([]);
  });
}

test.describe('teclado', () => {
  test('el primer Tab muestra "Saltar al contenido" y lleva al contenido', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'En celular no se navega con Tab');
    await page.goto('/productos');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Nuestros Productos' }),
    ).toBeVisible();

    await page.keyboard.press('Tab');
    const saltar = page.getByRole('link', { name: 'Saltar al contenido' });
    await expect(saltar).toBeFocused();
    await expect(saltar).toBeInViewport();

    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();
    // El siguiente Tab ya está dentro del contenido, no en el header.
    await page.keyboard.press('Tab');
    expect(
      await page.evaluate(() =>
        document.querySelector('main')?.contains(document.activeElement),
      ),
    ).toBe(true);
  });

  test('el elemento con foco tiene un contorno visible', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'En celular no se navega con Tab');
    await page.goto('/ingresar');
    await page.getByLabel('Email').focus();
    await page.keyboard.press('Tab');

    const contorno = await page
      .getByLabel('Contraseña')
      .evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(contorno).not.toBe('none');
  });

  test('se puede agregar al carrito e ir a pagar solo con el teclado', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'En celular no se navega con Tab');
    await page.goto('/productos');
    const agregar = page
      .getByRole('button', { name: 'Agregar al Carrito' })
      .first();
    await agregar.focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('link', { name: 'Carrito, 1 producto' }),
    ).toBeVisible();

    await page.getByRole('link', { name: 'Carrito, 1 producto' }).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('link', { name: 'Ir al Checkout' }).focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Checkout' }),
    ).toBeVisible();

    // Los campos se recorren en orden con Tab.
    await page.getByLabel('Nombre y apellido').focus();
    await page.keyboard.type('Ana Pérez');
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Email')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel(/Teléfono/)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('button', { name: 'Pagar con Mercado Pago' }),
    ).toBeFocused();
  });
});
