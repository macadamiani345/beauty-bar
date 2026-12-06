import { applyDecorators, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { OptionalJwtAuthGuard } from '../guards/optional-jwt-auth.guard';

/**
 * Ruta abierta a invitados que, si viene un access token, identifica al usuario.
 * Con @CurrentUser() se obtiene { id, role } o null.
 */
export function OptionalAuth() {
  return applyDecorators(
    UseGuards(OptionalJwtAuthGuard),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({
      description:
        'Se envió un token inválido o vencido (sin token, la ruta funciona como invitado)',
    }),
  );
}
