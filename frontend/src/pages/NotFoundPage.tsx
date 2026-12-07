import { Link } from 'react-router';

function NotFoundPage() {
  return (
    <section>
      <h1>Página no encontrada</h1>
      <p>La página que buscás no existe.</p>
      <Link to="/">Volver al inicio</Link>
    </section>
  );
}

export default NotFoundPage;
