import { Link } from 'react-router';
import { useAuth } from '../../auth/useAuth.ts';
import MisPedidos from '../MisPedidos/MisPedidos.tsx';
import './Perfil.css';

function Perfil() {
  const { usuario, cerrarSesion } = useAuth();

  // RequireAuth garantiza que haya sesión.
  if (!usuario) {
    return null;
  }

  return (
    <section className="perfil">
      <h2 className="tituloPagina">Mi cuenta</h2>

      <div className="perfil-datos">
        <div>
          <p className="perfil-nombre">
            {usuario.firstName} {usuario.lastName}
          </p>
          <p className="perfil-email">{usuario.email}</p>
        </div>
        <div className="perfil-acciones">
          {usuario.role === 'ADMIN' && (
            <Link to="/admin" className="btn-panel-admin">
              Panel de administración
            </Link>
          )}
          <button
            type="button"
            className="btn-cerrar-sesion"
            onClick={cerrarSesion}
          >
            Cerrar sesión
          </button>
        </div>
      </div>

      <MisPedidos />
    </section>
  );
}

export default Perfil;
