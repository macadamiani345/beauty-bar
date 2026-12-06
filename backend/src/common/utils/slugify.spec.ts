import { SLUG_PATTERN, slugify } from './slugify';

describe('slugify', () => {
  it('pasa a minúsculas, quita acentos y separa con guiones', () => {
    expect(slugify('Sombras Líquidas')).toBe('sombras-liquidas');
    expect(slugify("L'Oréal Paris")).toBe('l-oreal-paris');
  });

  it('colapsa separadores repetidos y recorta los extremos', () => {
    expect(slugify('  --Rubor   en  crema!!--  ')).toBe('rubor-en-crema');
  });

  it('devuelve un string vacío si no hay letras ni números', () => {
    expect(slugify('¡¿?! —')).toBe('');
  });

  it('procesa un texto de muchos guiones sin demorarse', () => {
    const onlyHyphens = '-'.repeat(100_000);
    const hyphensAroundWord = `${'-'.repeat(100_000)}base${'-'.repeat(100_000)}`;

    const start = Date.now();
    expect(slugify(onlyHyphens)).toBe('');
    expect(slugify(hyphensAroundWord)).toBe('');
    expect(Date.now() - start).toBeLessThan(100);
  });

  it('solo procesa los primeros 200 caracteres', () => {
    expect(slugify('a'.repeat(500))).toHaveLength(200);
    expect(slugify(`${'-'.repeat(150)}rubor${'-'.repeat(100)}`)).toBe('rubor');
  });

  it('genera slugs que cumplen SLUG_PATTERN', () => {
    for (const name of ['Base sérum luminosa', 'Dúo de rubor y bronzer']) {
      expect(slugify(name)).toMatch(SLUG_PATTERN);
    }
  });
});
