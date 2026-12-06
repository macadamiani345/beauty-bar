import {
  CheckoutRequest,
  CheckoutSession,
  PaymentGateway,
  PaymentGatewayError,
} from '../../src/payments/payment-gateway';

/**
 * Reemplaza a Mercado Pago en los e2e: nunca sale a la red.
 * Registra cada pedido de pago y se puede configurar para fallar.
 *   moduleRef.overrideProvider(PaymentGateway).useValue(fakeGateway)
 */
export class FakePaymentGateway extends PaymentGateway {
  readonly requests: CheckoutRequest[] = [];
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

  reset(): void {
    this.requests.length = 0;
    this.failNext = false;
  }
}
