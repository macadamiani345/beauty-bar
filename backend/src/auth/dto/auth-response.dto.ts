import { UserResponseDto } from '../../users/dto/user-response.dto';

export class AuthResponseDto {
  /** Se envía en el header Authorization: Bearer <accessToken>. Vence rápido (por defecto, 15 minutos). */
  accessToken: string;

  /** Sirve para pedir un par nuevo en POST /auth/refresh. Por defecto, vence en 7 días. */
  refreshToken: string;

  user: UserResponseDto;
}
