import { Transform } from 'class-transformer';

/** Recorta espacios y pasa el email a minúsculas. */
export function NormalizeEmail() {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );
}
