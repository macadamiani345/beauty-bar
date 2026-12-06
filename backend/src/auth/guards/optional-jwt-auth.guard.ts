import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';

/**
 * Para rutas que aceptan invitados: sin header Authorization deja request.user
 * en null; con un header, exige que sea un access token válido (no lo trata
 * como invitado en silencio).
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser>(
    err: unknown,
    user: TUser | false,
    _info: unknown,
    context: ExecutionContext,
  ): TUser | null {
    if (user && !err) {
      return user;
    }
    const request = context.switchToHttp().getRequest<Request>();
    if (!err && request.headers.authorization === undefined) {
      return null;
    }
    throw new UnauthorizedException('Token de acceso inválido o vencido');
  }
}
