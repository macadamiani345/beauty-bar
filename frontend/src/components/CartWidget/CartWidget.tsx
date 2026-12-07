import { Link } from 'react-router';
import carrito from '../../assets/img/carrito.webp';
import { useCart } from '../../cart/useCart.ts';
import './CartWidget.css';

function CartWidget() {
  const { totalCantidad } = useCart();

  return (
    <Link
      to="/carrito"
      className="cart-widget"
      aria-label={`Carrito, ${totalCantidad} ${totalCantidad === 1 ? 'producto' : 'productos'}`}
    >
      <img src={carrito} alt="" width="25" height="25" />
      {totalCantidad > 0 && (
        <span className="cart-badge" aria-hidden="true">
          {totalCantidad}
        </span>
      )}
    </Link>
  );
}

export default CartWidget;
