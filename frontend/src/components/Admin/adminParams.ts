/** Página de la URL (?page=), o 1 si falta o no es válida. */
export function parsePage(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

/**
 * Copia de los parámetros con un valor cambiado (o borrado si está vacío).
 * Cambiar un filtro vuelve a la página 1.
 */
export function withParam(
  params: URLSearchParams,
  key: string,
  value: string,
): URLSearchParams {
  const next = new URLSearchParams(params);
  if (value) {
    next.set(key, value);
  } else {
    next.delete(key);
  }
  if (key !== 'page') {
    next.delete('page');
  }
  return next;
}
