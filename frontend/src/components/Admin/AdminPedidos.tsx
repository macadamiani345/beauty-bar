import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import Swal from 'sweetalert2';
import {
  ADMIN_NEXT_STATUS,
  STATUS_ACTION_LABELS,
  type AdminOrder,
  type AdminOrderFilters,
} from '../../api/admin.ts';
import { ORDER_STATUS_LABELS, type OrderStatus } from '../../api/orders.ts';
import { useAdminOrders, useUpdateOrderStatus } from '../../hooks/useAdmin.ts';
import { errorMessage } from '../../utils/errorMessage.ts';
import { formatPrice } from '../../utils/formatPrice.ts';
import EstadoPedido from '../EstadoPedido/EstadoPedido.tsx';
import Cargando from '../Cargando/Cargando.tsx';
import Pagination from '../Pagination/Pagination.tsx';
import { parsePage, withParam } from './adminParams.ts';

const PAGE_SIZE = 10;

const ESTADOS = Object.keys(ORDER_STATUS_LABELS) as OrderStatus[];

const dateFormatter = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** Aviso antes de cada cambio: ninguno se puede deshacer. */
const CONFIRMACIONES: Partial<Record<OrderStatus, string>> = {
  SHIPPED: 'El pedido pasa a "Enviado". No se puede volver atrás.',
  DELIVERED: 'El pedido pasa a "Entregado" y queda cerrado.',
  CANCELLED:
    'El pedido se cancela y los productos vuelven al stock. No se puede deshacer.',
};

function PedidoAdmin({ pedido }: { pedido: AdminOrder }) {
  const cambiarEstado = useUpdateOrderStatus();
  const [error, setError] = useState<string | null>(null);
  const siguientes = ADMIN_NEXT_STATUS[pedido.status];
  const unidades = pedido.items.reduce((suma, item) => suma + item.quantity, 0);

  async function handleCambio(status: OrderStatus) {
    const { isConfirmed } = await Swal.fire({
      title: `${STATUS_ACTION_LABELS[status]} #${pedido.id.slice(0, 8)}?`,
      text: CONFIRMACIONES[status],
      icon: status === 'CANCELLED' ? 'warning' : 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, confirmar',
      cancelButtonText: 'Volver',
      confirmButtonColor: '#333',
      reverseButtons: true,
    });
    if (!isConfirmed) return;
    setError(null);
    cambiarEstado.mutate(
      { id: pedido.id, status },
      { onError: (e) => setError(errorMessage(e)) },
    );
  }

  return (
    <article className="admin-pedido">
      <div className="admin-pedido__encabezado">
        <div>
          <p className="admin-pedido__fecha">
            {dateFormatter.format(new Date(pedido.createdAt))}
          </p>
          <p className="admin-detalle">
            Pedido <span title={pedido.id}>#{pedido.id.slice(0, 8)}</span>
            {pedido.userId ? '' : ' · Invitado'}
          </p>
        </div>
        <EstadoPedido status={pedido.status} />
      </div>

      <div className="admin-pedido__cuerpo">
        <div>
          <p className="admin-pedido__comprador">{pedido.buyerName}</p>
          <p className="admin-detalle">
            <a href={`mailto:${pedido.buyerEmail}`}>{pedido.buyerEmail}</a>
            {pedido.buyerPhone ? ` · ${pedido.buyerPhone}` : ''}
          </p>
          {pedido.paymentId && (
            <p className="admin-detalle">
              Pago {pedido.paymentId}
              {pedido.paymentStatus ? ` (${pedido.paymentStatus})` : ''}
            </p>
          )}
        </div>
        <p className="admin-pedido__total">{formatPrice(pedido.total)}</p>
      </div>

      <details className="admin-pedido__items">
        <summary>
          {unidades} {unidades === 1 ? 'producto' : 'productos'}
        </summary>
        <ul>
          {pedido.items.map((item) => (
            <li key={item.product.id}>
              <span>
                {item.quantity} × {item.product.name}
              </span>
              <span>{formatPrice(item.subtotal)}</span>
            </li>
          ))}
        </ul>
      </details>

      {siguientes.length > 0 && (
        <div className="admin-pedido__acciones">
          {siguientes.map((status) => (
            <button
              key={status}
              type="button"
              className={`admin-btn ${status === 'CANCELLED' ? 'admin-btn--peligro' : 'admin-btn--principal'}`}
              onClick={() => void handleCambio(status)}
              disabled={cambiarEstado.isPending}
            >
              {cambiarEstado.isPending
                ? 'Guardando...'
                : STATUS_ACTION_LABELS[status]}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p className="admin-mensaje admin-mensaje--error" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}

function AdminPedidos() {
  const [searchParams, setSearchParams] = useSearchParams();
  const estadoParam = searchParams.get('estado') ?? '';
  const estado = ESTADOS.find((s) => s === estadoParam);
  const email = searchParams.get('email') ?? '';
  const page = parsePage(searchParams.get('page'));
  const [texto, setTexto] = useState(email);

  const filtros: AdminOrderFilters = {
    page,
    limit: PAGE_SIZE,
    status: estado,
    email: email || undefined,
  };
  const { data, isPending, isError, error, isPlaceholderData, refetch } =
    useAdminOrders(filtros);

  const setFiltro = (key: string, value: string) =>
    setSearchParams(withParam(searchParams, key, value));

  function handleBuscar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFiltro('email', texto.trim());
  }

  return (
    <div className="admin-seccion">
      <div className="admin-filtros">
        <form role="search" onSubmit={handleBuscar}>
          <label>
            <span>Email del comprador</span>
            <input
              type="search"
              value={texto}
              placeholder="ana@"
              onChange={(e) => setTexto(e.target.value)}
            />
          </label>
          <button type="submit" className="admin-btn">
            Buscar
          </button>
        </form>
        <label>
          <span>Estado</span>
          <select
            value={estado ?? ''}
            onChange={(e) => setFiltro('estado', e.target.value)}
          >
            <option value="">Todos</option>
            {ESTADOS.map((s) => (
              <option key={s} value={s}>
                {ORDER_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {isPending ? (
        <Cargando texto="Cargando pedidos..." />
      ) : isError ? (
        <div className="estado" role="alert">
          <p>No se pudieron cargar los pedidos.</p>
          <p>{errorMessage(error)}</p>
          <button type="button" onClick={() => void refetch()}>
            Reintentar
          </button>
        </div>
      ) : data.data.length === 0 ? (
        <p className="estado">No hay pedidos con estos filtros.</p>
      ) : (
        <>
          <p className="admin-total" aria-live="polite">
            {data.meta.total} {data.meta.total === 1 ? 'pedido' : 'pedidos'}
          </p>
          <div className="admin-pedidos" aria-busy={isPlaceholderData}>
            {data.data.map((pedido) => (
              <PedidoAdmin key={pedido.id} pedido={pedido} />
            ))}
          </div>
          <Pagination
            page={page}
            totalPages={data.meta.totalPages}
            onPageChange={(p) => setFiltro('page', p === 1 ? '' : String(p))}
          />
        </>
      )}
    </div>
  );
}

export default AdminPedidos;
