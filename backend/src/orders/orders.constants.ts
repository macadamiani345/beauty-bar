/**
 * Minutos que una orden PENDING reserva el stock esperando el pago.
 * Pasado ese tiempo, OrderExpirationTask la cancela y devuelve el stock.
 * La preferencia de Mercado Pago vence en el mismo plazo.
 */
export const PENDING_ORDER_TTL_MINUTES = 30;

/** Órdenes vencidas que se cancelan como máximo en cada corrida de la tarea. */
export const EXPIRATION_BATCH_SIZE = 100;
