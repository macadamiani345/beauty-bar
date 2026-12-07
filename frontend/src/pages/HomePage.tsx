import { Link } from 'react-router';

function HomePage() {
  return (
    <section>
      <h1>Beauty Bar</h1>
      <p>Maquillaje para todos los días.</p>
      <Link to="/productos">Ver productos</Link>
    </section>
  );
}

export default HomePage;
