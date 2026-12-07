const API_URL = import.meta.env.VITE_API_URL ?? '/api';

/** Error devuelto por la API, con el formato del filtro global del backend. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type QueryParams = Record<string, string | number | undefined>;

function buildUrl(path: string, params?: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return `${API_URL}${path}${query ? `?${query}` : ''}`;
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as { message?: string | string[] };
    const message = Array.isArray(body.message)
      ? body.message.join(', ')
      : body.message;
    return new ApiError(response.status, message ?? response.statusText);
  } catch {
    return new ApiError(response.status, response.statusText);
  }
}

export async function apiGet<T>(
  path: string,
  params?: QueryParams,
  signal?: AbortSignal,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(buildUrl(path, params), {
      headers: { Accept: 'application/json' },
      signal,
    });
  } catch (error) {
    // Una consulta cancelada (por ejemplo, al cambiar de página) no es un error.
    if (signal?.aborted) {
      throw error;
    }
    // Sin respuesta del servidor (caído o sin conexión): status 0 y un mensaje
    // en español en lugar del "Failed to fetch" del navegador.
    throw new ApiError(0, 'no hay conexión con el servidor');
  }
  if (!response.ok) {
    throw await toApiError(response);
  }
  return (await response.json()) as T;
}
