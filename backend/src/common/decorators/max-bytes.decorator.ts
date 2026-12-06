import { ValidateBy, ValidationOptions } from 'class-validator';

/**
 * Limita el largo en bytes (UTF-8), no en caracteres.
 * Útil para bcrypt, que ignora todo lo que pasa de 72 bytes.
 */
export function MaxBytes(max: number, options?: ValidationOptions) {
  return ValidateBy(
    {
      name: 'maxBytes',
      constraints: [max],
      validator: {
        validate: (value: unknown) =>
          typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= max,
        defaultMessage: (args) =>
          `${args?.property} no puede superar los ${max} bytes`,
      },
    },
    options,
  );
}
