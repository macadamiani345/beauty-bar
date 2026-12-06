import { IsJWT } from 'class-validator';

export class RefreshTokenDto {
  /** Refresh token recibido en el login, el registro o el último refresh. */
  @IsJWT()
  refreshToken: string;
}
