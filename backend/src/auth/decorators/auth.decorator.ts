import { applyDecorators, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Role } from '../../../generated/prisma/enums';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from './roles.decorator';

/**
 * Protege una ruta: exige access token válido (401) y, si se indican roles,
 * que el usuario tenga alguno (403).
 *   @Auth()            → cualquier usuario autenticado
 *   @Auth(Role.ADMIN)  → solo administradores
 */
export function Auth(...roles: Role[]) {
  const decorators = [
    UseGuards(JwtAuthGuard, RolesGuard),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({
      description: 'Falta el token de acceso, o es inválido o está vencido',
    }),
  ];

  if (roles.length > 0) {
    decorators.push(
      Roles(...roles),
      ApiForbiddenResponse({
        description: `Requiere rol: ${roles.join(' o ')}`,
      }),
    );
  }

  return applyDecorators(...decorators);
}
