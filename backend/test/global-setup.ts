import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { assertTestDatabase } from './utils/database';

/**
 * Corre una vez antes de todos los e2e:
 * 1. Carga backend/.env.test (si existe; en CI las variables vienen del workflow).
 * 2. Verifica que la base sea de test.
 * 3. Aplica las migraciones (prisma migrate deploy crea la base si no existe).
 * Las variables cargadas acá las heredan los procesos que corren los tests.
 */
export default function globalSetup(): void {
  config({
    path: resolve(__dirname, '../.env.test'),
    override: true,
    quiet: true,
  });
  assertTestDatabase(process.env.DATABASE_URL);

  try {
    execSync('npx prisma migrate deploy', {
      cwd: resolve(__dirname, '..'),
      env: process.env,
      stdio: 'pipe',
    });
  } catch (error) {
    const { stdout, stderr } = error as { stdout?: Buffer; stderr?: Buffer };
    throw new Error(
      `Falló prisma migrate deploy sobre la base de test:\n${String(stdout ?? '')}${String(stderr ?? '')}`,
    );
  }
}
