import { Link, NavLink } from 'react-router';
import { useCart } from '../../cart/useCart.ts';
import CategoryNav from '../CategoryNav/CategoryNav.tsx';
import './Header.css';

function Header() {
  const { totalQuantity } = useCart();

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
          <NavLink
            to="/carrito"
            className="header__link"
            aria-label={`Carrito, ${totalQuantity} ${totalQuantity === 1 ? 'producto' : 'productos'}`}
          >
            Carrito
            {totalQuantity > 0 && (
              <span className="header__badge" aria-hidden="true">
                {totalQuantity}
              </span>
            )}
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
