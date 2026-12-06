import { createHmac, timingSafeEqual } from 'node:crypto';

export type WebhookSignatureInput = {
  /** Header x-signature: "ts=1704908010,v1=<hmac en hex>". */
  signature: string | undefined;
  /** Header x-request-id. */
  requestId: string | undefined;
  /** Query param data.id (el id del pago). */
  dataId: string | undefined;
  secret: string;
};

/**
 * Valida la firma de una notificación de Mercado Pago.
 * El HMAC-SHA256 (con la clave secreta) se calcula sobre el texto
 *   id:<data.id>;request-id:<x-request-id>;ts:<ts>;
 * donde data.id va en minúsculas si es alfanumérico y se omite cada parte que
 * no venga en la notificación. Se compara en tiempo constante.
 */
export function isValidWebhookSignature({
  signature,
  requestId,
  dataId,
  secret,
}: WebhookSignatureInput): boolean {
  if (!signature) return false;

  const parts = new Map(
    signature.split(',').map((part) => {
      const [key, ...value] = part.trim().split('=');
      return [key, value.join('=')] as const;
    }),
  );
  const ts = parts.get('ts');
  const received = parts.get('v1');
  if (!ts || !received || !/^[0-9a-f]{64}$/i.test(received)) return false;

  const manifest =
    (dataId ? `id:${dataId.toLowerCase()};` : '') +
    (requestId ? `request-id:${requestId};` : '') +
    `ts:${ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest();

  return timingSafeEqual(expected, Buffer.from(received, 'hex'));
}
