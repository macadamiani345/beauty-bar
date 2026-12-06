import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role } from '../../../generated/prisma/enums';
import type { Env } from '../../config/env.validation';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy.validate', () => {
  const config = {
    get: () => 'access-secret-de-test-de-al-menos-32-caracteres',
  } as unknown as ConfigService<Env, true>;
  const strategy = new JwtStrategy(config);
  const sub = '8b2f6a3e-1c4d-4e5f-9a7b-0c1d2e3f4a5b';

  it('devuelve { id, role } para un access token válido', () => {
    expect(
      strategy.validate({ sub, role: Role.ADMIN, type: 'access' }),
    ).toEqual({ id: sub, role: Role.ADMIN });
  });

  it.each([
    ['type refresh', { sub, role: Role.CUSTOMER, type: 'refresh' }],
    ['sin type', { sub, role: Role.CUSTOMER }],
    ['sin sub', { role: Role.CUSTOMER, type: 'access' }],
    ['sin role', { sub, type: 'access' }],
    ['un rol inexistente', { sub, role: 'SUPERADMIN', type: 'access' }],
  ])('rechaza un payload con %s', (_case, payload) => {
    expect(() => strategy.validate(payload as never)).toThrow(
      new UnauthorizedException('Token de acceso inválido o vencido'),
    );
  });
});
