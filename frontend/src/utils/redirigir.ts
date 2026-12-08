/**
 * Lleva a otra página fuera de la app (por ejemplo, el pago de Mercado Pago).
 * Está aparte para poder reemplazarla en los tests: jsdom no navega.
 */
export function redirigir(url: string): void {
  window.location.assign(url);
}
