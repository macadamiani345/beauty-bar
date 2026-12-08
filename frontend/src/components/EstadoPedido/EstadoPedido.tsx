import { ORDER_STATUS_LABELS, type OrderStatus } from '../../api/orders.ts';
import './EstadoPedido.css';

/** Etiqueta con el estado de un pedido, cada estado con su color. */
function EstadoPedido({ status }: { status: OrderStatus }) {
  return (
    <span className={`pedido-estado pedido-estado--${status.toLowerCase()}`}>
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}

export default EstadoPedido;
