import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { MaxBytes } from '../../common/decorators/max-bytes.decorator';
import { NormalizeEmail } from '../../common/decorators/normalize-email.decorator';
import { Trim } from '../../common/decorators/trim.decorator';

export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt ignora lo que pasa de 72 bytes. */
export const PASSWORD_MAX_BYTES = 72;

export class RegisterDto {
  /** @example "ana@example.com" */
  @NormalizeEmail()
  @IsEmail()
  @MaxLength(254)
  email: string;

  /**
   * Entre 8 caracteres y 72 bytes (unos 72 caracteres sin acentos).
   * @example "unaClaveSegura123"
   */
  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH)
  @MaxBytes(PASSWORD_MAX_BYTES)
  password: string;

  /** @example "Ana" */
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  firstName: string;

  /** @example "García" */
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  lastName: string;
}
