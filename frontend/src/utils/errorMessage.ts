import { ApiError } from '../api/client.ts';

/** Mensaje para mostrarle a la persona a partir de un error de la API. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 0) {
      return 'No hay conexión con el servidor. Probá de nuevo en un momento.';
    }
    // 503: el backend explica qué pasó (por ejemplo, que no se pudo iniciar el pago).
    if (error.status === 503 && error.message) {
      return error.message;
    }
    if (error.status >= 500) {
      return 'Hubo un problema en el servidor. Probá de nuevo en un momento.';
    }
    return error.message.charAt(0).toUpperCase() + error.message.slice(1);
  }
  return 'Ocurrió un error inesperado. Probá de nuevo.';
}
