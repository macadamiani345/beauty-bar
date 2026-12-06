import { UnauthorizedException } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard.handleRequest', () => {
  const guard = new JwtAuthGuard();
  const user = { id: 'u', role: 'CUSTOMER' };

  it('devuelve el usuario si la estrategia lo validó', () => {
    expect(guard.handleRequest(null, user, undefined)).toBe(user);
  });

  it('avisa que falta el token si no vino el header', () => {
    expect(() =>
      guard.handleRequest(null, false, new Error('No auth token')),
    ).toThrow(new UnauthorizedException('Falta el token de acceso'));
  });

  it('responde token inválido o vencido en cualquier otro caso', () => {
    expect(() =>
      guard.handleRequest(null, false, new Error('jwt expired')),
    ).toThrow(new UnauthorizedException('Token de acceso inválido o vencido'));
    expect(() =>
      guard.handleRequest(new UnauthorizedException(), false, undefined),
    ).toThrow(new UnauthorizedException('Token de acceso inválido o vencido'));
  });
});
