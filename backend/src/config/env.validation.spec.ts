import { validateEnv } from './env.validation';

const validEnv = {
  PORT: '3000',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/beautybar',
  DIRECT_URL: 'postgresql://user:pass@localhost:5432/beautybar',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
};

describe('validateEnv', () => {
  it('acepta una configuración válida y aplica los valores por defecto', () => {
    const env = validateEnv(validEnv);

    expect(env.PORT).toBe(3000);
    expect(env.NODE_ENV).toBe('development');
    expect(env.JWT_ACCESS_EXPIRES_IN).toBe(15 * 60);
    expect(env.JWT_REFRESH_EXPIRES_IN).toBe(7 * 24 * 60 * 60);
  });

  it.each([
    ['30s', 30],
    ['15m', 900],
    ['2h', 7200],
    ['1d', 86400],
  ])('convierte el vencimiento %s a %i segundos', (value, seconds) => {
    const env = validateEnv({
      ...validEnv,
      JWT_ACCESS_EXPIRES_IN: value,
      JWT_REFRESH_EXPIRES_IN: '30d',
    });

    expect(env.JWT_ACCESS_EXPIRES_IN).toBe(seconds);
  });

  it.each(['15', '15 m', '0m', '-5m', '1w', 'quince'])(
    'rechaza el vencimiento con formato inválido "%s"',
    (value) => {
      expect(() =>
        validateEnv({ ...validEnv, JWT_ACCESS_EXPIRES_IN: value }),
      ).toThrow('JWT_ACCESS_EXPIRES_IN debe ser un número positivo');
    },
  );

  it('rechaza secretos de menos de 32 caracteres', () => {
    expect(() =>
      validateEnv({ ...validEnv, JWT_REFRESH_SECRET: 'corto' }),
    ).toThrow('JWT_REFRESH_SECRET debe tener al menos 32 caracteres');
  });

  it('rechaza que los dos secretos sean iguales', () => {
    expect(() =>
      validateEnv({
        ...validEnv,
        JWT_REFRESH_SECRET: validEnv.JWT_ACCESS_SECRET,
      }),
    ).toThrow('tienen que ser distintos');
  });

  it('rechaza un access token que dure tanto o más que el refresh', () => {
    expect(() =>
      validateEnv({
        ...validEnv,
        JWT_ACCESS_EXPIRES_IN: '7d',
        JWT_REFRESH_EXPIRES_IN: '7d',
      }),
    ).toThrow('JWT_ACCESS_EXPIRES_IN tiene que ser menor');
  });

  describe('Mercado Pago', () => {
    it('en desarrollo, las credenciales son opcionales y FRONTEND_URL tiene valor por defecto', () => {
      const env = validateEnv(validEnv);

      expect(env.MP_ACCESS_TOKEN).toBeUndefined();
      expect(env.API_PUBLIC_URL).toBeUndefined();
      expect(env.FRONTEND_URL).toBe('http://localhost:5173');
    });

    it.each(['MP_ACCESS_TOKEN', 'MP_WEBHOOK_SECRET', 'API_PUBLIC_URL'])(
      'en producción exige %s',
      (name) => {
        const production = {
          ...validEnv,
          NODE_ENV: 'production',
          MP_ACCESS_TOKEN: 'APP_USR-token',
          MP_WEBHOOK_SECRET: 'secreto',
          API_PUBLIC_URL: 'https://api.example.com',
        };

        expect(() => validateEnv(production)).not.toThrow();
        expect(() => validateEnv({ ...production, [name]: undefined })).toThrow(
          `${name} es obligatoria en producción`,
        );
      },
    );

    it('rechaza una API_PUBLIC_URL que no es https', () => {
      expect(() =>
        validateEnv({ ...validEnv, API_PUBLIC_URL: 'http://api.example.com' }),
      ).toThrow('API_PUBLIC_URL tiene que empezar con https://');
    });
  });
});
