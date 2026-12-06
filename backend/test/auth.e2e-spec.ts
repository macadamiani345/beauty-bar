import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { Role } from '../generated/prisma/enums';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { UserResponseDto } from '../src/users/dto/user-response.dto';
import { bearer, createUser, TEST_PASSWORD } from './utils/auth';
import { resetDatabase } from './utils/database';

type UserJson = Omit<UserResponseDto, 'createdAt' | 'updatedAt'> & {
  createdAt: string;
  updatedAt: string;
};
type AuthJson = { accessToken: string; refreshToken: string; user: UserJson };
type ErrorJson = { statusCode: number; message: string | string[] };

const auth = (res: Response) => res.body as AuthJson;
const error = (res: Response) => res.body as ErrorJson;

const NEW_USER = {
  email: 'ana@example.com',
  password: 'claveSegura123',
  firstName: 'Ana',
  lastName: 'García',
};

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const api = () => request(app.getHttpServer());

  // Para fabricar tokens (vencidos, con el claim cambiado...) con los secretos de la base de test.
  const jwt = new JwtService({});
  const accessSecret = () => process.env.JWT_ACCESS_SECRET!;
  const refreshSecret = () => process.env.JWT_REFRESH_SECRET!;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /auth/register', () => {
    it('crea un CUSTOMER y devuelve tokens que sirven para /auth/me', async () => {
      const res = await api()
        .post('/auth/register')
        .send({ ...NEW_USER, email: '  Ana@Example.COM ', firstName: ' Ana ' })
        .expect(201);

      expect(auth(res).user).toEqual({
        id: expect.any(String) as unknown,
        email: 'ana@example.com',
        firstName: 'Ana',
        lastName: 'García',
        role: Role.CUSTOMER,
        createdAt: expect.any(String) as unknown,
        updatedAt: expect.any(String) as unknown,
      });

      const me = await api()
        .get('/auth/me')
        .set(bearer(auth(res).accessToken))
        .expect(200);
      expect((me.body as UserJson).id).toBe(auth(res).user.id);
    });

    it('guarda la contraseña hasheada con bcrypt costo 12', async () => {
      await api().post('/auth/register').send(NEW_USER).expect(201);

      const stored = await prisma.user.findUnique({
        where: { email: NEW_USER.email },
      });
      expect(stored?.passwordHash).toMatch(/^\$2b\$12\$/);
      expect(stored?.passwordHash).not.toContain(NEW_USER.password);
    });

    it('responde 409 si el email ya existe, sin importar mayúsculas', async () => {
      await api().post('/auth/register').send(NEW_USER).expect(201);

      const res = await api()
        .post('/auth/register')
        .send({ ...NEW_USER, email: 'ANA@example.com' })
        .expect(409);

      expect(error(res).message).toBe('Ya existe una cuenta con ese email');
    });

    it.each([
      [
        'una contraseña de 7 caracteres',
        { password: '1234567' },
        'password must be longer than or equal to 8 characters',
      ],
      [
        'una contraseña de más de 72 bytes',
        { password: 'ñ'.repeat(37) },
        'password no puede superar los 72 bytes',
      ],
      ['un email inválido', { email: 'no-es-email' }, 'email must be an email'],
      [
        'un rol en el body',
        { role: Role.ADMIN },
        'property role should not exist',
      ],
    ])('rechaza %s', async (_case, override, message) => {
      const res = await api()
        .post('/auth/register')
        .send({ ...NEW_USER, ...override })
        .expect(400);

      expect(error(res).message).toEqual([message]);
      expect(await prisma.user.count()).toBe(0);
    });

    it('acepta una contraseña de exactamente 72 bytes', async () => {
      await api()
        .post('/auth/register')
        .send({ ...NEW_USER, password: 'ñ'.repeat(36) })
        .expect(201);
    });
  });

  describe('POST /auth/login', () => {
    beforeEach(async () => {
      await createUser(prisma, { email: NEW_USER.email });
    });

    it('devuelve tokens y el usuario, sin importar mayúsculas en el email', async () => {
      const res = await api()
        .post('/auth/login')
        .send({ email: 'ANA@EXAMPLE.COM', password: TEST_PASSWORD })
        .expect(200);

      expect(auth(res).user.email).toBe(NEW_USER.email);
      expect(auth(res).user).not.toHaveProperty('passwordHash');
      expect(auth(res).accessToken).toEqual(expect.any(String));
      expect(auth(res).refreshToken).toEqual(expect.any(String));
    });

    it.each([
      ['una contraseña incorrecta', NEW_USER.email, 'otraClave999'],
      ['un email inexistente', 'nadie@example.com', TEST_PASSWORD],
    ])(
      'responde 401 con el mismo mensaje ante %s',
      async (_case, email, password) => {
        const res = await api()
          .post('/auth/login')
          .send({ email, password })
          .expect(401);

        expect(error(res).message).toBe('Email o contraseña incorrectos');
      },
    );
  });

  describe('POST /auth/refresh', () => {
    let tokens: AuthJson;

    beforeEach(async () => {
      const res = await api().post('/auth/register').send(NEW_USER).expect(201);
      tokens = auth(res);
    });

    it('devuelve un par nuevo que sirve para /auth/me', async () => {
      const res = await api()
        .post('/auth/refresh')
        .send({ refreshToken: tokens.refreshToken })
        .expect(200);

      await api()
        .get('/auth/me')
        .set(bearer(auth(res).accessToken))
        .expect(200);
    });

    it('refleja un cambio de rol en el nuevo access token', async () => {
      await prisma.user.update({
        where: { id: tokens.user.id },
        data: { role: Role.ADMIN },
      });

      const res = await api()
        .post('/auth/refresh')
        .send({ refreshToken: tokens.refreshToken })
        .expect(200);

      expect(auth(res).user.role).toBe(Role.ADMIN);
      await api()
        .post('/categories')
        .set(bearer(auth(res).accessToken))
        .send({ name: 'Iluminadores' })
        .expect(201);
    });

    it.each([
      ['el access token', () => tokens.accessToken],
      [
        'un token con el secreto de refresh y type access',
        () =>
          jwt.sign(
            { sub: tokens.user.id, role: Role.ADMIN, type: 'access' },
            { secret: refreshSecret(), expiresIn: 600 },
          ),
      ],
      [
        'un refresh token vencido',
        () =>
          jwt.sign(
            {
              sub: tokens.user.id,
              type: 'refresh',
              exp: Math.floor(Date.now() / 1000) - 10,
            },
            { secret: refreshSecret() },
          ),
      ],
    ])('responde 401 con %s', async (_case, buildToken) => {
      const res = await api()
        .post('/auth/refresh')
        .send({ refreshToken: buildToken() })
        .expect(401);

      expect(error(res).message).toBe('Refresh token inválido o vencido');
    });

    it('responde 401 si la cuenta ya no existe', async () => {
      await prisma.user.delete({ where: { id: tokens.user.id } });

      await api()
        .post('/auth/refresh')
        .send({ refreshToken: tokens.refreshToken })
        .expect(401);
    });

    it('responde 400 si el refreshToken no es un JWT', async () => {
      await api()
        .post('/auth/refresh')
        .send({ refreshToken: 'hola' })
        .expect(400);
    });
  });

  describe('GET /auth/me', () => {
    let tokens: AuthJson;

    beforeEach(async () => {
      const res = await api().post('/auth/register').send(NEW_USER).expect(201);
      tokens = auth(res);
    });

    it('devuelve el perfil sin el hash de la contraseña', async () => {
      const res = await api()
        .get('/auth/me')
        .set(bearer(tokens.accessToken))
        .expect(200);

      expect(res.body).toEqual(tokens.user);
      expect(res.body).not.toHaveProperty('passwordHash');
    });

    it('responde 401 "Falta el token de acceso" sin header', async () => {
      const res = await api().get('/auth/me').expect(401);

      expect(error(res).message).toBe('Falta el token de acceso');
    });

    it.each([
      ['el refresh token', () => tokens.refreshToken],
      [
        'un token con el secreto de access y type refresh',
        () =>
          jwt.sign(
            { sub: tokens.user.id, role: Role.CUSTOMER, type: 'refresh' },
            { secret: accessSecret(), expiresIn: 600 },
          ),
      ],
      [
        'un access token vencido',
        () =>
          jwt.sign(
            {
              sub: tokens.user.id,
              role: Role.CUSTOMER,
              type: 'access',
              exp: Math.floor(Date.now() / 1000) - 10,
            },
            { secret: accessSecret() },
          ),
      ],
      ['un texto que no es JWT', () => 'hola'],
    ])('responde 401 con %s', async (_case, buildToken) => {
      const res = await api()
        .get('/auth/me')
        .set(bearer(buildToken()))
        .expect(401);

      expect(error(res).message).toBe('Token de acceso inválido o vencido');
    });

    it('responde 401 si la cuenta ya no existe', async () => {
      await prisma.user.delete({ where: { id: tokens.user.id } });

      await api().get('/auth/me').set(bearer(tokens.accessToken)).expect(401);
    });
  });
});
