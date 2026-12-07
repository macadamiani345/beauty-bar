import { Link } from 'react-router';
import { useAuth } from '../../auth/useAuth.ts';
import './CuentaWidget.css';

/** Ícono de cuenta del header: lleva al perfil o a iniciar sesión. */
function CuentaWidget() {
  const { usuario } = useAuth();

  return (
    <Link
      to={usuario ? '/perfil' : '/ingresar'}
      className="cuenta-widget"
      aria-label={
        usuario ? `Mi cuenta (${usuario.firstName})` : 'Iniciar sesión'
      }
      title={usuario ? 'Mi cuenta' : 'Iniciar sesión'}
    >
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <circle
          cx="12"
          cy="8"
          r="4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      {usuario && (
        <span className="cuenta-widget__nombre">{usuario.firstName}</span>
      )}
    </Link>
  );
}

export default CuentaWidget;
