import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/useAuth.ts';
import RequireAuth from '../RequireAuth/RequireAuth.tsx';

interface RequireAdminProps {
  children: ReactNode;
}

/**
 * Ruta solo para administradores. Es una ayuda de la interfaz: quien protege
 * los datos es el backend, que responde 403 a cualquier otro rol.
 */
function RequireAdmin({ children }: RequireAdminProps) {
  const { usuario } = useAuth();

  return (
    <RequireAuth>
      {usuario?.role === 'ADMIN' ? (
        children
      ) : (
        <section className="estado">
          <p>No tenés permiso para ver esta página.</p>
          <Link to="/" className="btn-volver">
            Volver al inicio
          </Link>
        </section>
      )}
    </RequireAuth>
  );
}

export default RequireAdmin;
