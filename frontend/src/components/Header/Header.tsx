import { useState, type FormEvent } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import CartWidget from '../CartWidget/CartWidget.tsx';
import './Header.css';

function Header() {
  const [busqueda, setBusqueda] = useState('');
  const navigate = useNavigate();

  function handleBuscar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const termino = busqueda.trim();
    void navigate(
      termino ? `/productos?q=${encodeURIComponent(termino)}` : '/productos',
    );
  }

  return (
    <header>
      <section>
        <p>El secreto de la belleza es ser tú misma</p>
      </section>

      <section className="variosEncabezado">
        <div className="contenedor">
          <div className="fuenteLogo">
            <Link to="/">
              <h1>Beauty Bar</h1>
            </Link>
          </div>
          <form className="buscador" role="search" onSubmit={handleBuscar}>
            <input
              type="search"
              placeholder="Buscar"
              aria-label="Buscar productos"
              maxLength={100}
              value={busqueda}
              onChange={(event) => setBusqueda(event.target.value)}
            />
            <button type="submit" aria-label="Buscar">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
                <line x1="16.5" y1="16.5" x2="21" y2="21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </form>
          <CartWidget />
        </div>
      </section>

      <section>
        <nav aria-label="Navegación principal">
          <ul>
            <li>
              <NavLink to="/productos">Productos</NavLink>
            </li>
            <li>
              <NavLink to="/tienda">Tienda</NavLink>
            </li>
            <li>
              <NavLink to="/tutoriales">Tutoriales</NavLink>
            </li>
            <li>
              <NavLink to="/conoce">Conoce Beauty Bar</NavLink>
            </li>
          </ul>
        </nav>
      </section>
    </header>
  );
}

export default Header;
