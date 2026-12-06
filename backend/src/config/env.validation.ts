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
    /** Access Token de Mercado Pago (el de prueba en desarrollo). Obligatorio en producción. */
    MP_ACCESS_TOKEN: z.string().min(1).optional(),
    /** Clave secreta de los webhooks de Mercado Pago, para validar la firma. Obligatoria en producción. */
    MP_WEBHOOK_SECRET: z.string().min(1).optional(),
    /** Adonde vuelve el comprador después de pagar. */
    FRONTEND_URL: z.string().url().default('http://localhost:5173'),
    /**
     * URL pública de esta API, para que Mercado Pago envíe las notificaciones de pago.
     * Tiene que ser https y accesible desde internet. Obligatoria en producción.
     */
    API_PUBLIC_URL: z
      .string()
      .url()
      .startsWith('https://', 'API_PUBLIC_URL tiene que empezar con https://')
      .optional(),
  })
  .refine((env) => env.JWT_ACCESS_SECRET !== env.JWT_REFRESH_SECRET, {
    message: 'JWT_ACCESS_SECRET y JWT_REFRESH_SECRET tienen que ser distintos',
    path: ['JWT_REFRESH_SECRET'],
  })
  .refine((env) => env.JWT_ACCESS_EXPIRES_IN < env.JWT_REFRESH_EXPIRES_IN, {
    message:
      'JWT_ACCESS_EXPIRES_IN tiene que ser menor que JWT_REFRESH_EXPIRES_IN',
    path: ['JWT_ACCESS_EXPIRES_IN'],
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.MP_ACCESS_TOKEN, {
    message: 'MP_ACCESS_TOKEN es obligatoria en producción',
    path: ['MP_ACCESS_TOKEN'],
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.MP_WEBHOOK_SECRET, {
    message: 'MP_WEBHOOK_SECRET es obligatoria en producción',
    path: ['MP_WEBHOOK_SECRET'],
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.API_PUBLIC_URL, {
    message: 'API_PUBLIC_URL es obligatoria en producción',
    path: ['API_PUBLIC_URL'],
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  return envSchema.parse(config);
}
