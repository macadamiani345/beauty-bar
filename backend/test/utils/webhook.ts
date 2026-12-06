import { createHmac, randomUUID } from 'node:crypto';

/**
 * Headers y query de una notificación de pago firmada como lo hace Mercado Pago,
 * con la MP_WEBHOOK_SECRET de .env.test.
 */
export function signedPaymentNotification(
  paymentId: string,
  { secret = process.env.MP_WEBHOOK_SECRET!, type = 'payment' } = {},
) {
  const requestId = randomUUID();
  const ts = String(Math.floor(Date.now() / 1000));
  const v1 = createHmac('sha256', secret)
    .update(`id:${paymentId};request-id:${requestId};ts:${ts};`)
    .digest('hex');

  return {
    query: { 'data.id': paymentId, type },
    headers: { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': requestId },
    // Mercado Pago también manda un body, pero el webhook no lo usa.
    body: { action: 'payment.updated', type, data: { id: paymentId } },
  };
}
