import {
  CheckoutRequest,
  CheckoutSession,
  PaymentGateway,
  PaymentGatewayError,
  PaymentInfo,
} from '../../src/payments/payment-gateway';

/**
 * Reemplaza a Mercado Pago en los e2e: nunca sale a la red.
 * Registra cada pedido de pago, simula pagos y se puede configurar para fallar.
 *   moduleRef.overrideProvider(PaymentGateway).useValue(fakeGateway)
 */
export class FakePaymentGateway extends PaymentGateway {
  readonly requests: CheckoutRequest[] = [];
  /** Pagos que "existen" en Mercado Pago, por id. */
  readonly payments = new Map<string, PaymentInfo>();
  failNext = false;

  createCheckout(request: CheckoutRequest): Promise<CheckoutSession> {
    if (this.failNext) {
      this.failNext = false;
      return Promise.reject(new PaymentGatewayError('Fallo simulado'));
    }
    this.requests.push(request);
    return Promise.resolve({
      preferenceId: `pref-${request.orderId}`,
      checkoutUrl: `https://mp.test/checkout?pref_id=pref-${request.orderId}`,
    });
  }

  getPayment(paymentId: string): Promise<PaymentInfo> {
    if (this.failNext) {
      this.failNext = false;
      return Promise.reject(new PaymentGatewayError('Fallo simulado'));
    }
    const payment = this.payments.get(paymentId);
    return payment
      ? Promise.resolve(payment)
      : Promise.reject(new PaymentGatewayError('Pago inexistente'));
  }

  /** Simula un pago en Mercado Pago (por defecto, aprobado en ARS). */
  addPayment(payment: Partial<PaymentInfo> & Pick<PaymentInfo, 'id'>): void {
    this.payments.set(payment.id, {
      status: 'approved',
      statusDetail: 'accredited',
      orderId: null,
      amount: 0,
      currency: 'ARS',
      ...payment,
    });
  }

  reset(): void {
    this.requests.length = 0;
    this.payments.clear();
    this.failNext = false;
  }
}
