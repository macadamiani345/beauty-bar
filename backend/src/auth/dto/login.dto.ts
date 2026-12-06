import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { NormalizeEmail } from '../../common/decorators/normalize-email.decorator';

export class LoginDto {
  /** @example "ana@example.com" */
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email: string;

  /**
   * Sin largo mínimo: si la política cambia, las contraseñas viejas siguen sirviendo.
   * @example "unaClaveSegura123"
   */
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  password: string;
}
