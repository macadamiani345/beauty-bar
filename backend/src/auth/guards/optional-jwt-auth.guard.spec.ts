import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard';

function buildContext(authorization?: string) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        headers: authorization === undefined ? {} : { authorization },
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('OptionalJwtAuthGuard.handleRequest', () => {
  const guard = new OptionalJwtAuthGuard();
  const user = { id: 'u', role: 'CUSTOMER' };
  const noToken = new Error('No auth token');

  it('devuelve el usuario si el token es válido', () => {
    expect(
      guard.handleRequest(null, user, undefined, buildContext('Bearer x')),
    ).toBe(user);
  });

  it('devuelve null (invitado) si no se envió el header', () => {
    expect(
      guard.handleRequest(null, false, noToken, buildContext()),
    ).toBeNull();
  });

  it.each([
    ['un token inválido o vencido', 'Bearer x', null, new Error('jwt expired')],
    ['un header sin Bearer', 'Basic abc', null, noToken],
    ['un header vacío', '', null, noToken],
    [
      'un error de la estrategia',
      'Bearer x',
      new UnauthorizedException(),
      undefined,
    ],
  ])('responde 401 con %s', (_case, header, err, info) => {
    expect(() =>
      guard.handleRequest(err, false, info, buildContext(header)),
    ).toThrow(new UnauthorizedException('Token de acceso inválido o vencido'));
  });
});
