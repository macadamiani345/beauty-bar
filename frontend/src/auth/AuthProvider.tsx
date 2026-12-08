import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { login, refresh, register, type User } from '../api/auth.ts';
import { ApiError, apiRequest } from '../api/client.ts';
import { AuthContext, type AuthContextValue } from './AuthContext.ts';
import {
  loadSession,
  saveSession,
  SESSION_STORAGE_KEY,
  type Session,
} from './session.ts';

interface AuthProviderProps {
  children: ReactNode;
}

function AuthProvider({ children }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const [session, setSessionState] = useState<Session | null>(loadSession);
  // Copia siempre actualizada para las llamadas asíncronas (el estado de
  // React se actualiza recién en el próximo render).
  const sessionRef = useRef(session);
  // Si varias llamadas reciben un 401 a la vez, se hace un solo refresh.
  const refreshing = useRef<Promise<Session | null> | null>(null);

  const applySession = useCallback(
    (next: Session | null) => {
      // Los datos privados (pedidos, panel admin) no pueden quedar visibles
      // para otra cuenta.
      if (
        next?.user.id !== sessionRef.current?.user.id ||
        next?.user.role !== sessionRef.current?.user.role
      ) {
        queryClient.removeQueries({ queryKey: ['orders'] });
        queryClient.removeQueries({ queryKey: ['admin'] });
      }
      sessionRef.current = next;
      setSessionState(next);
    },
    [queryClient],
  );

  const setSession = useCallback(
    (next: Session | null) => {
      applySession(next);
      saveSession(next);
    },
    [applySession],
  );

  // Iniciar o cerrar sesión en otra pestaña se refleja en esta.
  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === SESSION_STORAGE_KEY || event.key === null) {
        applySession(loadSession());
      }
    }
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [applySession]);

  const renovarSesion = useCallback((): Promise<Session | null> => {
    const actual = sessionRef.current;
    if (!actual) {
      return Promise.resolve(null);
    }
    refreshing.current ??= refresh(actual.refreshToken)
      .then(
        (nueva) => {
          setSession(nueva);
          return nueva;
        },
        (error: unknown) => {
          // Refresh vencido o inválido: hay que volver a iniciar sesión.
          // Con un error de red se conserva la sesión para reintentar después.
          if (error instanceof ApiError && error.status === 401) {
            setSession(null);
            return null;
          }
          throw error;
        },
      )
      .finally(() => {
        refreshing.current = null;
      });
    return refreshing.current;
  }, [setSession]);

  const fetchConSesion = useCallback<AuthContextValue['fetchConSesion']>(
    async (path, options = {}) => {
      const actual = sessionRef.current;
      if (!actual) {
        throw new ApiError(401, 'Tenés que iniciar sesión');
      }
      try {
        return await apiRequest(path, {
          ...options,
          token: actual.accessToken,
        });
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) {
          throw error;
        }
        // Si otra llamada ya renovó los tokens, se usan esos.
        const nueva =
          sessionRef.current && sessionRef.current !== actual
            ? sessionRef.current
            : await renovarSesion();
        if (!nueva) {
          throw new ApiError(401, 'Tu sesión venció. Volvé a iniciar sesión.');
        }
        return apiRequest(path, { ...options, token: nueva.accessToken });
      }
    },
    [renovarSesion],
  );

  // Al abrir la página se confirma que la sesión guardada siga siendo válida
  // y se actualizan los datos del usuario (por ejemplo, si cambió su rol).
  useEffect(() => {
    if (!sessionRef.current) {
      return;
    }
    fetchConSesion<User>('/auth/me').then(
      (user) => {
        if (sessionRef.current) {
          setSession({ ...sessionRef.current, user });
        }
      },
      () => {
        // Si la sesión venció, fetchConSesion ya la cerró; si no hay conexión,
        // se sigue mostrando la sesión guardada.
      },
    );
  }, [fetchConSesion, setSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      usuario: session?.user ?? null,
      iniciarSesion: async (datos) => setSession(await login(datos)),
      registrarse: async (datos) => setSession(await register(datos)),
      cerrarSesion: () => setSession(null),
      fetchConSesion,
    }),
    [session, setSession, fetchConSesion],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export default AuthProvider;
