import { INestApplication } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types';
import type { PrismaClient } from '../../generated/prisma/client';
import { Role } from '../../generated/prisma/enums';

export const TEST_PASSWORD = 'claveDeTest123';

/**
 * Hash de TEST_PASSWORD con costo 4 (la app usa 12). bcrypt.compare toma el costo
 * del hash guardado, así que el login real de los tests tarda ~1 ms en vez de ~250 ms.
 */
let testPasswordHash: Promise<string> | undefined;
const getTestPasswordHash = () =>
  (testPasswordHash ??= bcrypt.hash(TEST_PASSWORD, 4));

/** Crea un usuario directamente en la base (con TEST_PASSWORD como contraseña). */
export async function createUser(
  prisma: PrismaClient,
  { role = Role.CUSTOMER, email }: { role?: Role; email?: string } = {},
) {
  return prisma.user.create({
    data: {
      email: email ?? `${role.toLowerCase()}@test.com`,
      passwordHash: await getTestPasswordHash(),
      firstName: role === Role.ADMIN ? 'Admin' : 'Cliente',
      lastName: 'Test',
      role,
    },
  });
}

/**
 * Crea un usuario con el rol indicado y devuelve su access token, obtenido con el login real.
 * Pasar un email para tener más de un usuario del mismo rol en un test.
 */
export async function loginAs(
  app: INestApplication<App>,
  prisma: PrismaClient,
  role: Role,
  email?: string,
): Promise<string> {
  const user = await createUser(prisma, { role, email });
  const res = await request(app.getHttpServer())
    .post('/auth/login')
    .send({ email: user.email, password: TEST_PASSWORD })
    .expect(200);
  return (res.body as { accessToken: string }).accessToken;
}

/** Header Authorization listo para supertest: .set(bearer(token)). */
export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
