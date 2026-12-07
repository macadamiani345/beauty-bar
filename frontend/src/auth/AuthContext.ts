import { createContext } from 'react';
import type { LoginData, RegisterData, User } from '../api/auth.ts';
import type { RequestOptions } from '../api/client.ts';

export interface AuthContextValue {
  /** null si no hay sesión iniciada. */
  usuario: User | null;
  iniciarSesion: (datos: LoginData) => Promise<void>;
  registrarse: (datos: RegisterData) => Promise<void>;
  cerrarSesion: () => void;
  /**
   * Llama a la API con el access token. Si venció, lo renueva con el refresh
   * token y reintenta una vez; si tampoco se puede, cierra la sesión.
   */
  fetchConSesion: <T>(
    path: string,
    options?: Omit<RequestOptions, 'token'>,
  ) => Promise<T>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
