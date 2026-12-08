import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import CartWidget from '../CartWidget/CartWidget.tsx';
import CuentaWidget from '../CuentaWidget/CuentaWidget.tsx';
import { useAuth } from '../../auth/useAuth.ts';
import './Header.css';

const enlaces = [
  { to: '/productos', texto: 'Productos' },
  { to: '/tienda', texto: 'Tienda' },
  { to: '/tutoriales', texto: 'Tutoriales' },
  { to: '/conoce', texto: 'Conoce Beauty Bar' },
];

function Header() {
  const [busqueda, setBusqueda] = useState('');
  // En pantallas chicas el menú es desplegable; en computadora se ignora.
  const [menuAbierto, setMenuAbierto] = useState(false);
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const enlacesVisibles =
    usuario?.role === 'ADMIN'
      ? [...enlaces, { to: '/admin', texto: 'Panel admin' }]
      : enlaces;

  const cerrarMenu = () => setMenuAbierto(false);

  function handleBuscar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const termino = busqueda.trim();
    cerrarMenu();
    void navigate(
      termino ? `/productos?q=${encodeURIComponent(termino)}` : '/productos',
    );
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      cerrarMenu();
    }
  }

  return (
    <header onKeyDown={handleKeyDown}>
      <section>
        <p>El secreto de la belleza es ser tú misma</p>
      </section>

      <section className="variosEncabezado">
        <div className="contenedor">
          <div className="fuenteLogo">
            <Link to="/" onClick={cerrarMenu}>
              <span className="logo-texto">Beauty Bar</span>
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
              <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
                aria-hidden="true"
              >
                <circle
                  cx="11"
                  cy="11"
                  r="7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <line
                  x1="16.5"
                  y1="16.5"
                  x2="21"
                  y2="21"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </form>
          <CuentaWidget />
          <CartWidget />
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={menuAbierto}
            aria-controls="menu-principal"
            aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
            onClick={() => setMenuAbierto((abierto) => !abierto)}
          >
            <span className="menu-toggle__barras" aria-hidden="true" />
          </button>
        </div>
      </section>

      <section>
        <nav
          id="menu-principal"
          aria-label="Navegación principal"
          className={menuAbierto ? 'abierto' : undefined}
        >
          <ul>
            {enlacesVisibles.map(({ to, texto }) => (
              <li key={to}>
                <NavLink to={to} onClick={cerrarMenu}>
                  {texto}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </section>
    </header>
  );
}

export default Header;
