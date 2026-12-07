import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../../auth/useAuth.ts';

interface RequireAuthProps {
  children: ReactNode;
}

/**
 * Ruta solo para usuarios con sesión: sin sesión, manda a iniciar sesión y
 * guarda la página pedida para volver a ella después.
 */
function RequireAuth({ children }: RequireAuthProps) {
  const { usuario } = useAuth();
  const location = useLocation();

  if (!usuario) {
    return (
      <Navigate
        to="/ingresar"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }
  return children;
}

export default RequireAuth;
