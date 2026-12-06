import { z } from 'zod';

const SECONDS_PER_UNIT = { s: 1, m: 60, h: 3600, d: 86400 } as const;

/** Duración tipo "15m" o "7d", convertida a segundos. */
function duration(name: string, defaultValue: string) {
  return z
    .string()
    .regex(
      /^[1-9]\d*[smhd]$/,
      `${name} debe ser un número positivo seguido de s, m, h o d (ej: 15m, 7d)`,
    )
    .default(defaultValue)
    .transform((value) => {
      const unit = value.slice(-1) as keyof typeof SECONDS_PER_UNIT;
      return Number(value.slice(0, -1)) * SECONDS_PER_UNIT[unit];
    });
}

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().positive(),
    DATABASE_URL: z.string().url(),
    DIRECT_URL: z.string().url(),
    REDIS_URL: z.string().optional(),
    JWT_ACCESS_SECRET: z
      .string()
      .min(32, 'JWT_ACCESS_SECRET debe tener al menos 32 caracteres'),
    JWT_REFRESH_SECRET: z
      .string()
      .min(32, 'JWT_REFRESH_SECRET debe tener al menos 32 caracteres'),
    /** En segundos (se configura como "15m"). */
    JWT_ACCESS_EXPIRES_IN: duration('JWT_ACCESS_EXPIRES_IN', '15m'),
    /** En segundos (se configura como "7d"). */
    JWT_REFRESH_EXPIRES_IN: duration('JWT_REFRESH_EXPIRES_IN', '7d'),
  })
  .refine((env) => env.JWT_ACCESS_SECRET !== env.JWT_REFRESH_SECRET, {
    message: 'JWT_ACCESS_SECRET y JWT_REFRESH_SECRET tienen que ser distintos',
    path: ['JWT_REFRESH_SECRET'],
  })
  .refine((env) => env.JWT_ACCESS_EXPIRES_IN < env.JWT_REFRESH_EXPIRES_IN, {
    message:
      'JWT_ACCESS_EXPIRES_IN tiene que ser menor que JWT_REFRESH_EXPIRES_IN',
    path: ['JWT_ACCESS_EXPIRES_IN'],
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  return envSchema.parse(config);
}
