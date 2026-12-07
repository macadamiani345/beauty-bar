import type { AuthResponse, User } from '../api/auth.ts';

/**
 * Sesión guardada en localStorage para que sobreviva a las recargas.
 *
 * El backend devuelve los tokens en el body (no en cookies), así que el
 * frontend los tiene que guardar. localStorage es accesible desde JavaScript:
 * si la página tuviera una vulnerabilidad XSS, un script podría leerlos. Se
 * acota el riesgo con un access token que vence a los 15 minutos; la
 * alternativa más segura (refresh token en una cookie httpOnly) requiere
 * cambios en el backend.
 */
export type Session = AuthResponse;

export const SESSION_STORAGE_KEY = 'beautybar:session';

function isUser(value: unknown): value is User {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const user = value as Record<string, unknown>;
  return (
    typeof user.id === 'string' &&
    typeof user.email === 'string' &&
    typeof user.firstName === 'string' &&
    typeof user.lastName === 'string' &&
    (user.role === 'CUSTOMER' || user.role === 'ADMIN')
  );
}

export function parseSession(raw: string | null): Session | null {
  if (!raw) {
    return null;
  }
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    return typeof value.accessToken === 'string' &&
      typeof value.refreshToken === 'string' &&
      isUser(value.user)
      ? (value as unknown as Session)
      : null;
  } catch {
    return null;
  }
}

/** Lee la sesión guardada; si está corrupta o es de otra versión, la ignora. */
export function loadSession(): Session | null {
  try {
    return parseSession(localStorage.getItem(SESSION_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveSession(session: Session | null): void {
  try {
    if (session) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Sin localStorage la sesión dura hasta recargar la página.
  }
}
