import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router';
import { loadLastOrder, ORDER_STATUS_LABELS } from '../../api/orders.ts';
import { useAuth } from '../../auth/useAuth.ts';
import { useCart } from '../../cart/useCart.ts';
import { useOrderStatus } from '../../hooks/useOrderStatus.ts';
import { formatPrice } from '../../utils/formatPrice.ts';
import './PagoResultado.css';

type Resultado = 'aprobado' | 'en-proceso' | 'rechazado' | 'no-completado';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Lo que informa Mercado Pago en la URL de regreso. Es solo una primera
 * indicación (se puede modificar a mano): el pago lo confirma el backend con
 * el webhook.
 */
function resultadoDesdeUrl(status: string | null): Resultado {
  switch (status) {
    case 'approved':
      return 'aprobado';
    case 'pending':
    case 'in_process':
      return 'en-proceso';
    case 'rejected':
      return 'rechazado';
    default:
      return 'no-completado';
  }
}

const TEXTOS: Record<Resultado, { titulo: string; detalle: string }> = {
  aprobado: {
    titulo: '¡Gracias por tu compra!',
    detalle: 'Mercado Pago aprobó tu pago.',
  },
  'en-proceso': {
    titulo: 'Tu pago está en proceso',
    detalle:
      'Mercado Pago todavía está procesando el pago. El pedido se confirma cuando se acredite.',
  },
  rechazado: {
    titulo: 'El pago fue rechazado',
    detalle:
      'No se realizó ningún cobro. Podés intentar de nuevo con otro medio de pago.',
  },
  'no-completado': {
    titulo: 'El pago no se completó',
    detalle: 'No se realizó ningún cobro. Tus productos siguen en el carrito.',
  },
};

function PagoResultado() {
  const [searchParams] = useSearchParams();
  const { usuario } = useAuth();
  const { limpiarCarrito } = useCart();

  const resultado = resultadoDesdeUrl(
    searchParams.get('status') ?? searchParams.get('collection_status'),
  );
  const referencia = searchParams.get('external_reference');
  const ultimo = loadLastOrder();
  const pedidoId =
    referencia && UUID.test(referencia) ? referencia : (ultimo?.id ?? null);
  const total = ultimo && ultimo.id === pedidoId ? ultimo.total : null;
  const pagoIniciado = resultado === 'aprobado' || resultado === 'en-proceso';

  const { data: estadoReal } = useOrderStatus(pedidoId);

  // Con el pago aprobado o en proceso el pedido ya está hecho: se vacía el
  // carrito para no crear otro igual. Si falló, se conserva para reintentar.
  useEffect(() => {
    if (pagoIniciado) {
      limpiarCarrito();
    }
  }, [pagoIniciado, limpiarCarrito]);

  const { titulo, detalle } = TEXTOS[resultado];

  return (
    <section className="pago-resultado">
      <div
        className={`pago-resultado__caja pago-resultado__caja--${resultado}`}
      >
        <h1>{titulo}</h1>
        <p>{detalle}</p>

        {pedidoId && (
          <div className="pago-resultado__pedido">
            <p>Número de pedido:</p>
            <span className="orden-id">{pedidoId}</span>
            {total !== null && <p>Total: {formatPrice(total)}</p>}
            {estadoReal && (
              <p className="pago-resultado__estado" aria-live="polite">
                Estado del pedido:{' '}
                <strong>{ORDER_STATUS_LABELS[estadoReal]}</strong>
                {estadoReal === 'PENDING' &&
                  pagoIniciado &&
                  ' (esperando la confirmación de Mercado Pago...)'}
              </p>
            )}
          </div>
        )}

        {pagoIniciado && !usuario && (
          <p className="pago-resultado__nota">
            Guardá el número de pedido para cualquier consulta.
          </p>
        )}

        <div className="pago-resultado__acciones">
          {pagoIniciado ? (
            <>
              {usuario && (
                <Link to="/perfil" className="btn-confirmar">
                  Ver mis pedidos
                </Link>
              )}
              <Link to="/productos" className="btn-secundario">
                Seguir comprando
              </Link>
            </>
          ) : (
            <>
              <Link to="/checkout" className="btn-confirmar">
                Intentar de nuevo
              </Link>
              <Link to="/carrito" className="btn-secundario">
                Volver al carrito
              </Link>
            </>
          )}
        </div>

        {!pagoIniciado && pedidoId && (
          <p className="pago-resultado__nota">
            El pedido sin pagar se cancela solo a los 30 minutos y los productos
            vuelven a estar disponibles.
          </p>
        )}
      </div>
    </section>
  );
}

export default PagoResultado;
