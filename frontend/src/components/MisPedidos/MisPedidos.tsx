import { Link, useSearchParams } from 'react-router';
import { ORDER_STATUS_LABELS, type Order } from '../../api/orders.ts';
import { useMyOrders } from '../../hooks/useMyOrders.ts';
import { errorMessage } from '../../utils/errorMessage.ts';
import { formatPrice } from '../../utils/formatPrice.ts';
import Pagination from '../Pagination/Pagination.tsx';
import './MisPedidos.css';

const dateFormatter = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function Pedido({ pedido }: { pedido: Order }) {
  return (
    <article className="pedido">
      <div className="pedido-encabezado">
        <div>
          <p className="pedido-fecha">
            {dateFormatter.format(new Date(pedido.createdAt))}
          </p>
          <p className="pedido-numero">
            Pedido <span title={pedido.id}>#{pedido.id.slice(0, 8)}</span>
          </p>
        </div>
        <span
          className={`pedido-estado pedido-estado--${pedido.status.toLowerCase()}`}
        >
          {ORDER_STATUS_LABELS[pedido.status]}
        </span>
      </div>

      <ul className="pedido-items">
        {pedido.items.map((item) => (
          <li key={item.product.id}>
            {item.product.imageUrl ? (
              <img
                src={item.product.imageUrl}
                alt=""
                width="56"
                height="56"
                loading="lazy"
              />
            ) : (
              <span className="pedido-sin-imagen" aria-hidden="true" />
            )}
            <Link to={`/detalle/${item.product.id}`} className="pedido-nombre">
              {item.product.name}
            </Link>
            <span className="pedido-cantidad">
              {item.quantity} × {formatPrice(item.unitPrice)}
            </span>
            <span className="pedido-subtotal">
              {formatPrice(item.subtotal)}
            </span>
          </li>
        ))}
      </ul>

      <p className="pedido-total">Total: {formatPrice(pedido.total)}</p>
    </article>
  );
}

function MisPedidos() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const { data, isPending, isError, error, refetch, isPlaceholderData } =
    useMyOrders(page);

  function irAPagina(nueva: number) {
    setSearchParams(nueva > 1 ? { page: String(nueva) } : {});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <section className="mis-pedidos" aria-labelledby="titulo-pedidos">
      <h3 id="titulo-pedidos">Mis pedidos</h3>

      {isPending ? (
        <p className="estado">Cargando pedidos...</p>
      ) : isError ? (
        <div className="estado" role="alert">
          <p>No se pudieron cargar tus pedidos.</p>
          <p>{errorMessage(error)}</p>
          <button type="button" onClick={() => void refetch()}>
            Reintentar
          </button>
        </div>
      ) : data.data.length === 0 ? (
        <div className="estado">
          <p>Todavía no hiciste ningún pedido.</p>
          <Link to="/productos" className="btn-volver">
            Ir a la tienda
          </Link>
        </div>
      ) : (
        <>
          <div
            className={isPlaceholderData ? 'resultados-cargando' : undefined}
          >
            {data.data.map((pedido) => (
              <Pedido key={pedido.id} pedido={pedido} />
            ))}
          </div>
          <Pagination
            page={data.meta.page}
            totalPages={data.meta.totalPages}
            onPageChange={irAPagina}
          />
        </>
      )}
    </section>
  );
}

export default MisPedidos;
