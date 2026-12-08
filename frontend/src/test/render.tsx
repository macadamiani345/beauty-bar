import type { ReactElement, ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { vi } from 'vitest';
import type { User } from '../api/auth.ts';
import { AuthContext, type AuthContextValue } from '../auth/AuthContext.ts';
import CartProvider from '../cart/CartProvider.tsx';

interface Opciones {
  /** Usuario con sesión; sin esto, se navega como invitado. */
  usuario?: User | null;
  fetchConSesion?: AuthContextValue['fetchConSesion'];
  ruta?: string;
}

/**
 * Renderiza con los mismos providers que la app (React Query, sesión, carrito
 * y router). La sesión es falsa: cada test elige el usuario y cómo responde la
 * API con sesión. Las otras rutas muestran su path, para comprobar a dónde se
 * navegó.
 */
export function renderConProviders(
  ui: ReactElement,
  { usuario = null, fetchConSesion = vi.fn(), ruta = '/' }: Opciones = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const auth: AuthContextValue = {
    usuario,
    iniciarSesion: vi.fn(),
    registrarse: vi.fn(),
    cerrarSesion: vi.fn(),
    fetchConSesion,
  };

  function Providers({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <AuthContext value={auth}>
          <CartProvider>
            <MemoryRouter initialEntries={[ruta]}>
              <Routes>
                <Route path={ruta} element={children} />
                <Route path="*" element={<p>Ruta: {ruta}</p>} />
              </Routes>
            </MemoryRouter>
          </CartProvider>
        </AuthContext>
      </QueryClientProvider>
    );
  }

  return { ...render(ui, { wrapper: Providers }), auth };
}
