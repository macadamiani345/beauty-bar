import { Link } from 'react-router';
import { useCart } from '../../cart/useCart.ts';
import { formatPrice } from '../../utils/formatPrice.ts';
import './Carrito.css';

function Carrito() {
  const {
    carrito,
    eliminarProducto,
    vaciarCarrito,
    totalPrecio,
    aumentarCantidad,
    disminuirCantidad,
  } = useCart();

  return (
    <section className="resumenCompra">
      <h1 className="visually-hidden">Tu carrito</h1>
      <div className="listadoProductosCarrito">
        <h2>Resumen</h2>

        {carrito.length === 0 ? (
          <div className="carrito-vacio">
            <p>No tienes productos en el carrito.</p>
            <Link to="/productos" className="btn-volver">
              Ir a la tienda
            </Link>
          </div>
        ) : (
          <>
            <ul className="lista-carrito">
              {carrito.map((prod) => (
                <li key={prod.id} className="item-carrito">
                  <Link to={`/detalle/${prod.id}`} className="nombre-prod">
                    {prod.name}
                  </Link>

                  <div className="controles-cantidad">
                    <button
                      type="button"
                      onClick={() => disminuirCantidad(prod.id)}
                      aria-label={`Disminuir cantidad de ${prod.name}`}
                    >
                      -
                    </button>
                    <span className="cantidad">{prod.quantity}</span>
                    <button
                      type="button"
                      onClick={() => aumentarCantidad(prod.id)}
                      disabled={prod.quantity >= prod.stock}
                      aria-label={`Aumentar cantidad de ${prod.name}`}
                    >
                      +
                    </button>
                  </div>

                  <span className="precio-prod">
                    {formatPrice(prod.price * prod.quantity)}
                  </span>

                  <button
                    type="button"
                    className="btn-eliminar"
                    onClick={() => eliminarProducto(prod.id)}
                    aria-label={`Quitar ${prod.name} del carrito`}
                  >
                    🗑️
                  </button>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={vaciarCarrito}
              className="btn-vaciar"
            >
              Vaciar Carrito
            </button>
          </>
        )}
      </div>

      {carrito.length > 0 && (
        <div className="totalCompraCarrito">
          <p>Total: {formatPrice(totalPrecio)}</p>
          <Link to="/checkout" className="btn-comprar">
            Ir al Checkout
          </Link>
          <p className="aclaracion">
            El total final se confirma al crear el pedido.
          </p>
        </div>
      )}
    </section>
  );
}

export default Carrito;
