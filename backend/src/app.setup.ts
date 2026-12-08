import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from './config/env.validation';

/**
 * Configuración HTTP de la app, compartida por main.ts y los tests e2e (así
 * los e2e prueban lo mismo que corre en producción).
 */
export function setupApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // Solo el frontend puede llamar a la API desde el navegador. En desarrollo
  // no hace falta: Vite reenvía /api al backend y el navegador ve un solo origen.
  app.enableCors({
    // Con una lista, a un origen que no está no se le responde ningún
    // Access-Control-Allow-Origin (con un texto, se devuelve siempre ese).
    origin: [config.get('FRONTEND_URL', { infer: true })],
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  });

  // Render manda SIGTERM antes de reemplazar la instancia en cada deploy:
  // se terminan las peticiones en curso y se cierra la conexión a la base.
  app.enableShutdownHooks();
}
