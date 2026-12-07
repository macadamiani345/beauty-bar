import { Link } from 'react-router';
import './NoEncontrado.css';

function NoEncontrado() {
  return (
    <section className="no-encontrado">
      <p className="no-encontrado__codigo" aria-hidden="true">
        404
      </p>
      <h2>Página no encontrada</h2>
      <p>La página que buscás no existe o cambió de lugar.</p>
      <div className="no-encontrado__acciones">
        <Link to="/" className="btn-confirmar">
          Ir al inicio
        </Link>
        <Link to="/productos" className="btn-secundario">
          Ver productos
        </Link>
      </div>
    </section>
  );
}

export default NoEncontrado;
