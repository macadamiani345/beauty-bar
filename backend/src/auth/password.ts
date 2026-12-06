import * as bcrypt from 'bcrypt';

/**
 * Reglas de contraseñas, compartidas por el registro, el login y el seed del admin.
 */

/** Costo de bcrypt: ~250 ms por hash. OWASP recomienda 10 como mínimo. */
export const BCRYPT_ROUNDS = 12;

export const PASSWORD_MIN_LENGTH = 8;

/** bcrypt ignora lo que pasa de 72 bytes. */
export const PASSWORD_MAX_BYTES = 72;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}
