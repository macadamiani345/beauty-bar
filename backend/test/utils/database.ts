import type { PrismaClient } from '../../generated/prisma/client';

/**
 * Corta la ejecución si la base no termina en _test.
 * Los e2e vacían las tablas: nunca deben correr contra la base de desarrollo.
 */
export function assertTestDatabase(url: string | undefined): void {
  if (!url) {
    throw new Error(
      'DATABASE_URL no está definida para los tests e2e. Revisá backend/.env.test.',
    );
  }
  const databaseName = new URL(url).pathname.slice(1);
  if (!databaseName.endsWith('_test')) {
    throw new Error(
      `Los tests e2e solo corren contra una base que termine en _test (se recibió "${databaseName}"). Revisá backend/.env.test.`,
    );
  }
}

/** Vacía todas las tablas (menos la de migraciones) y reinicia los ids autoincrementales. */
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  assertTestDatabase(process.env.DATABASE_URL);

  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'
  `;
  if (tables.length === 0) return;

  const tableList = tables
    .map(({ tablename }) => `"public"."${tablename}"`)
    .join(', ');
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${tableList} RESTART IDENTITY CASCADE`,
  );
}
