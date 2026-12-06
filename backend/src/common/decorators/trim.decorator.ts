import { Transform } from 'class-transformer';

/** Recorta los espacios de los extremos si el valor es un string. */
export function Trim() {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
}
