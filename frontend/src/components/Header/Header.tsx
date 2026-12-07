import { Link, NavLink } from 'react-router';
import CategoryNav from '../CategoryNav/CategoryNav.tsx';
import './Header.css';

function Header() {
  return (
    <header className="header">
      <div className="header__content">
        <Link to="/" className="header__brand">
          Beauty Bar
        </Link>
        <nav className="header__nav" aria-label="Navegación principal">
          <NavLink to="/productos" className="header__link">
            Productos
          </NavLink>
          <NavLink to="/carrito" className="header__link">
            Carrito
          </NavLink>
        </nav>
      </div>
      <div className="header__categories">
        <CategoryNav />
      </div>
    </header>
  );
}

export default Header;
