/**
 * Adónde volver después de iniciar sesión. La ruta protegida guarda la página
 * pedida en `location.state.from`; solo se aceptan rutas internas.
 */
export function destinoDespuesDeIngresar(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' &&
    from.startsWith('/') &&
    !from.startsWith('//')
    ? from
    : '/perfil';
}
