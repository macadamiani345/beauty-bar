import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Role } from '../../../generated/prisma/enums';
import type { Env } from '../../config/env.validation';
import { AuthenticatedUser } from '../types/authenticated-user';
import { AccessTokenPayload } from '../types/jwt-payload';

const ROLES: readonly string[] = Object.values(Role);

/**
 * Valida el access token del header Authorization: Bearer.
 * passport-jwt verifica firma (secreto de access), vencimiento y algoritmo;
 * validate() exige además type: 'access'.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService<Env, true>) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.get('JWT_ACCESS_SECRET', { infer: true }),
      algorithms: ['HS256'],
      ignoreExpiration: false,
    });
  }

  validate(payload: Partial<AccessTokenPayload>): AuthenticatedUser {
    // Segunda barrera, además del secreto: el token tiene que ser de tipo access.
    if (
      payload.type !== 'access' ||
      typeof payload.sub !== 'string' ||
      typeof payload.role !== 'string' ||
      !ROLES.includes(payload.role)
    ) {
      throw new UnauthorizedException('Token de acceso inválido o vencido');
    }
    return { id: payload.sub, role: payload.role };
  }
}
