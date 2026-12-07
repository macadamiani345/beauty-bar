import { Link } from 'react-router';
import { useCart } from '../cart/useCart.ts';
import { formatPrice } from '../utils/formatPrice.ts';
import QuantitySelector from '../components/QuantitySelector/QuantitySelector.tsx';
import './CartPage.css';

function CartPage() {
  const {
    items,
    totalPrice,
    increaseItem,
    decreaseItem,
    removeItem,
    clearCart,
  } = useCart();

  if (items.length === 0) {
    return (
      <section className="cart-page__empty">
        <h1>Tu carrito está vacío</h1>
        <Link to="/productos">Ver productos</Link>
      </section>
    );
  }

  return (
    <section>
      <h1>Carrito</h1>

      <ul className="cart-page__list">
        {items.map((item) => (
          <li key={item.id} className="cart-page__item">
            {item.imageUrl ? (
              <img src={item.imageUrl} alt="" className="cart-page__image" />
            ) : (
              <div className="cart-page__image cart-page__image--empty" />
            )}

            <div className="cart-page__info">
              <Link to={`/detalle/${item.id}`} className="cart-page__name">
                {item.name}
              </Link>
              {item.brand && <p className="cart-page__brand">{item.brand}</p>}
              <p className="cart-page__unit-price">
                {formatPrice(item.price)} c/u
              </p>
            </div>

            <QuantitySelector
              value={item.quantity}
              max={item.stock}
              onIncrease={() => increaseItem(item.id)}
              onDecrease={() => decreaseItem(item.id)}
              label={item.name}
            />

            <p className="cart-page__subtotal">
              {formatPrice(item.price * item.quantity)}
            </p>

            <button
              type="button"
              className="cart-page__remove"
              onClick={() => removeItem(item.id)}
              aria-label={`Quitar ${item.name} del carrito`}
            >
              Quitar
            </button>
          </li>
        ))}
      </ul>

      <div className="cart-page__summary">
        <button type="button" className="cart-page__clear" onClick={clearCart}>
          Vaciar carrito
        </button>
        <p className="cart-page__total">
          Total: <strong>{formatPrice(totalPrice)}</strong>
        </p>
      </div>
      <p className="cart-page__note">
        El total final se confirma al crear el pedido.
      </p>
    </section>
  );
}

export default CartPage;
