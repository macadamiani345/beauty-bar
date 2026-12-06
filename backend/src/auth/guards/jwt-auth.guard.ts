import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/** Exige un access token válido. Deja { id, role } en request.user. */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser>(
    err: unknown,
    user: TUser | false,
    info: unknown,
  ): TUser {
    if (user && !err) {
      return user;
    }
    const missingToken =
      info instanceof Error && info.message === 'No auth token';
    throw new UnauthorizedException(
      missingToken
        ? 'Falta el token de acceso'
        : 'Token de acceso inválido o vencido',
    );
  }
}
