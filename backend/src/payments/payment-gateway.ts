/** Un ítem a cobrar, con el precio ya calculado por el backend. */
export type CheckoutItem = {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
};

export type CheckoutRequest = {
  orderId: string;
  items: CheckoutItem[];
  buyer: { name: string; email: string };
  /** Después de esta fecha ya no se puede pagar (la orden vence). */
  expiresAt: Date;
};

export type CheckoutSession = {
  /** Id de la preferencia en Mercado Pago. */
  preferenceId: string;
  /** Página de pago a la que se redirige al comprador. */
  checkoutUrl: string;
};

/** Un pago tal como lo informa la pasarela (la fuente de verdad, no la notificación). */
export type PaymentInfo = {
  id: string;
  /** approved, rejected, pending, in_process, cancelled, refunded, charged_back… */
  status: string;
  statusDetail: string | null;
  /** Id de la orden (external_reference de la preferencia). */
  orderId: string | null;
  amount: number;
  currency: string;
};

/** La pasarela no está configurada o no pudo completar la operación. */
export class PaymentGatewayError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaymentGatewayError';
  }
}

/**
 * Contrato de la pasarela de pago. La app depende de esta clase, no de
 * Mercado Pago: en los tests se reemplaza por una implementación falsa.
 * (Es una clase abstracta y no una interface para poder usarla como token de inyección.)
 */
export abstract class PaymentGateway {
  abstract createCheckout(request: CheckoutRequest): Promise<CheckoutSession>;

  /** Consulta un pago por su id. */
  abstract getPayment(paymentId: string): Promise<PaymentInfo>;
}
