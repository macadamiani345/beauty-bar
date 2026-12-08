import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../../api/client.ts';
import { saveLastOrder } from '../../api/orders.ts';
import { useAuth } from '../../auth/useAuth.ts';
import { useCart } from '../../cart/useCart.ts';
import { useCreateOrder } from '../../hooks/useCreateOrder.ts';
import { errorMessage } from '../../utils/errorMessage.ts';
import { formatPrice } from '../../utils/formatPrice.ts';
import { redirigir } from '../../utils/redirigir.ts';
import './Checkout.css';

// Mismo formato que valida el backend (CreateOrderDto.buyerPhone).
const TELEFONO = /^\+?[\d\s-]{6,20}$/;

/** Solo se redirige a una página de pago segura. */
function esUrlDePagoValida(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

function Checkout() {
  const { usuario } = useAuth();
  const { carrito, totalPrecio } = useCart();
  const crearOrden = useCreateOrder();
  const [comprador, setComprador] = useState(() => ({
    nombre: usuario ? `${usuario.firstName} ${usuario.lastName}` : '',
    email: usuario?.email ?? '',
    telefono: '',
  }));
  const [error, setError] = useState('');
  const [sinStock, setSinStock] = useState(false);
  const [redirigiendo, setRedirigiendo] = useState(false);
  // Evita dos pedidos con un doble clic: el botón se deshabilita recién en el
  // próximo render, y el segundo clic puede llegar antes.
  const enviandoRef = useRef(false);

  if (carrito.length === 0 && !redirigiendo) {
    return (
      <section className="checkout-container">
        <h2 className="tituloPagina">Checkout</h2>
        <div className="estado">
          <p>Tu carrito está vacío.</p>
          <Link to="/productos" className="btn-volver">
            Ir a la tienda
          </Link>
        </div>
      </section>
    );
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    setComprador((prev) => ({ ...prev, [name]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviandoRef.current) {
      return;
    }
    const telefono = comprador.telefono.trim();
    if (telefono && !TELEFONO.test(telefono)) {
      setError(
        'El teléfono solo puede tener números, espacios y guiones (entre 6 y 20), con un + opcional al principio.',
      );
      return;
    }
    setError('');
    setSinStock(false);
    enviandoRef.current = true;

    crearOrden.mutate(
      {
        // Solo productos y cantidades: el precio lo pone el backend.
        items: carrito.map((item) => ({
          productId: item.id,
          quantity: item.quantity,
        })),
        buyerName: comprador.nombre.trim(),
        buyerEmail: comprador.email.trim(),
        ...(telefono && { buyerPhone: telefono }),
      },
      {
        onSuccess: (orden) => {
          if (!esUrlDePagoValida(orden.paymentUrl)) {
            enviandoRef.current = false;
            setError(
              'No se pudo abrir la página de pago. Probá de nuevo en un momento.',
            );
            return;
          }
          saveLastOrder({ id: orden.id, total: orden.total });
          setRedirigiendo(true);
          // El carrito se vacía recién cuando vuelve con el pago hecho: si el
          // pago falla, se puede intentar de nuevo con los mismos productos.
          redirigir(orden.paymentUrl);
        },
        onError: (err) => {
          enviandoRef.current = false;
          setSinStock(err instanceof ApiError && err.status === 409);
          setError(errorMessage(err));
        },
      },
    );
  }

  const enviando = crearOrden.isPending || redirigiendo;

  return (
    <section className="checkout-container">
      <h2 className="tituloPagina">Checkout</h2>

      <div className="checkout-contenido">
        <div className="checkout-resumen">
          <h3>Resumen de compra</h3>
          <ul>
            {carrito.map((item) => (
              <li key={item.id}>
                <span>
                  {item.name} x {item.quantity}
                </span>
                <span>{formatPrice(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="total">Total: {formatPrice(totalPrecio)}</p>
          <p className="checkout-aclaracion">
            El total final lo confirma el sistema con los precios actuales al
            crear el pedido.
          </p>
          <Link to="/carrito" className="checkout-editar">
            Modificar carrito
          </Link>
        </div>

        <form className="checkout-form" onSubmit={handleSubmit}>
          <h3>Tus datos</h3>

          {!usuario && (
            <p className="checkout-invitado">
              Estás comprando como invitado.{' '}
              <Link to="/ingresar" state={{ from: '/checkout' }}>
                Iniciá sesión
              </Link>{' '}
              para ver este pedido en tu historial.
            </p>
          )}

          <label>
            Nombre y apellido
            <input
              name="nombre"
              autoComplete="name"
              required
              maxLength={100}
              value={comprador.nombre}
              onChange={handleChange}
            />
          </label>
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={comprador.email}
              onChange={handleChange}
            />
          </label>
          <label>
            <span>
              Teléfono <span className="opcional">(opcional)</span>
            </span>
            <input
              name="telefono"
              type="tel"
              autoComplete="tel"
              maxLength={20}
              value={comprador.telefono}
              onChange={handleChange}
            />
          </label>

          {error && (
            <div className="checkout-error" role="alert">
              <p>{error}</p>
              {sinStock && (
                <Link to="/carrito">Ajustá las cantidades en el carrito</Link>
              )}
            </div>
          )}

          <button type="submit" className="btn-confirmar" disabled={enviando}>
            {redirigiendo
              ? 'Redirigiendo a Mercado Pago...'
              : crearOrden.isPending
                ? 'Procesando...'
                : 'Pagar con Mercado Pago'}
          </button>
          <p className="checkout-aclaracion">
            Vas a completar el pago en Mercado Pago. Tenés 30 minutos para
            pagar; después el pedido se cancela y los productos vuelven a estar
            disponibles.
          </p>
        </form>
      </div>
    </section>
  );
}

export default Checkout;
