/**
 * Largo máximo del texto que se procesa. Acota el trabajo de las regex
 * y alcanza de sobra para los nombres que admiten los DTOs (≤ 120).
 */
const MAX_INPUT_LENGTH = 200;

/**
 * Convierte un texto en un slug apto para URLs:
 * "Sombras Líquidas" -> "sombras-liquidas".
 */
export function slugify(text: string): string {
  return (
    text
      .slice(0, MAX_INPUT_LENGTH)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      // El paso anterior deja como mucho un guion seguido,
      // así que alcanza con recortar uno por extremo.
      .replace(/^-|-$/g, '')
  );
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
