import { createHmac } from 'node:crypto';
import { isValidWebhookSignature } from './webhook-signature';

const SECRET = 'clave-secreta-de-test';
const REQUEST_ID = 'bb56a2f1-6aae-46ac-982e-9dcd3581d08e';
const TS = '1704908010';

const sign = (manifest: string, secret = SECRET) =>
  createHmac('sha256', secret).update(manifest).digest('hex');

const valid = {
  signature: `ts=${TS},v1=${sign(`id:123456;request-id:${REQUEST_ID};ts:${TS};`)}`,
  requestId: REQUEST_ID,
  dataId: '123456',
  secret: SECRET,
};

describe('isValidWebhookSignature', () => {
  it('acepta una firma correcta', () => {
    expect(isValidWebhookSignature(valid)).toBe(true);
  });

  it('tolera espacios y el orden inverso de las partes del header', () => {
    const v1 = sign(`id:123456;request-id:${REQUEST_ID};ts:${TS};`);

    expect(
      isValidWebhookSignature({ ...valid, signature: `v1=${v1}, ts=${TS}` }),
    ).toBe(true);
  });

  it('usa data.id en minúsculas si es alfanumérico', () => {
    const signature = `ts=${TS},v1=${sign(`id:abc123;request-id:${REQUEST_ID};ts:${TS};`)}`;

    expect(
      isValidWebhookSignature({ ...valid, signature, dataId: 'ABC123' }),
    ).toBe(true);
  });

  it('omite del texto firmado las partes que no vienen', () => {
    const signature = `ts=${TS},v1=${sign(`ts:${TS};`)}`;

    expect(
      isValidWebhookSignature({
        ...valid,
        signature,
        dataId: undefined,
        requestId: undefined,
      }),
    ).toBe(true);
  });

  it.each([
    ['otro id de pago', { dataId: '999999' }],
    ['otro request id', { requestId: 'otro-request' }],
    ['otra clave secreta', { secret: 'otra-clave' }],
    ['sin header', { signature: undefined }],
    ['header sin ts', { signature: `v1=${'a'.repeat(64)}` }],
    ['header sin v1', { signature: `ts=${TS}` }],
    ['v1 que no es hex de 64', { signature: `ts=${TS},v1=hola` }],
    ['otro ts', { signature: valid.signature.replace(TS, '1704908011') }],
  ])('rechaza la notificación con %s', (_case, override) => {
    expect(isValidWebhookSignature({ ...valid, ...override })).toBe(false);
  });
});
