import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { Role } from '../../generated/prisma/enums';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

// bcrypt real; compare envuelto en jest.fn para poder verificar sus llamadas.
jest.mock('bcrypt', () => {
  const actual = jest.requireActual<typeof import('bcrypt')>('bcrypt');
  return {
    ...actual,
    compare: jest.fn((data: string, hash: string) =>
      actual.compare(data, hash),
    ),
  };
});

// Costo 4 para que los tests sean rápidos (la app usa 12).
jest.mock('./password', () => ({
  ...jest.requireActual<typeof import('./password')>('./password'),
  hashPassword: (password: string) => bcrypt.hash(password, 4),
}));

const env = {
  JWT_ACCESS_SECRET: 'access-secret-de-test-de-al-menos-32-caracteres',
  JWT_REFRESH_SECRET: 'refresh-secret-de-test-de-al-menos-32-caracteres',
  JWT_ACCESS_EXPIRES_IN: 900,
  JWT_REFRESH_EXPIRES_IN: 604800,
};

const USER_ID = '8b2f6a3e-1c4d-4e5f-9a7b-0c1d2e3f4a5b';
const PASSWORD = 'claveSegura123';

function buildUser(overrides: Record<string, unknown> = {}) {
  return {
    id: USER_ID,
    email: 'ana@example.com',
    firstName: 'Ana',
    lastName: 'García',
    role: Role.CUSTOMER,
    createdAt: new Date('2026-08-01T12:00:00Z'),
    updatedAt: new Date('2026-08-01T12:00:00Z'),
    ...overrides,
  };
}

type Payload = Record<string, unknown> & { iat: number; exp: number };

describe('AuthService', () => {
  let service: AuthService;
  let jwt: JwtService;
  let users: {
    findByEmailWithPassword: jest.Mock;
    findById: jest.Mock;
    create: jest.Mock;
  };

  const verifyAccess = (token: string) =>
    jwt.verify<Payload>(token, { secret: env.JWT_ACCESS_SECRET });
  const verifyRefresh = (token: string) =>
    jwt.verify<Payload>(token, { secret: env.JWT_REFRESH_SECRET });

  beforeEach(async () => {
    users = {
      findByEmailWithPassword: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
    };
    jwt = new JwtService({});

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: users },
        { provide: JwtService, useValue: jwt },
        {
          provide: ConfigService,
          useValue: { get: (key: keyof typeof env) => env[key] },
        },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    const dto = {
      email: 'ana@example.com',
      password: PASSWORD,
      firstName: 'Ana',
      lastName: 'García',
    };

    it('guarda la contraseña hasheada, nunca en texto plano', async () => {
      users.findByEmailWithPassword.mockResolvedValue(null);
      users.create.mockResolvedValue(buildUser());

      await service.register(dto);

      const [data] = users.create.mock.calls[0] as [
        { passwordHash: string; password?: string },
      ];
      expect(data).not.toHaveProperty('password');
      expect(data.passwordHash).not.toBe(PASSWORD);
      await expect(bcrypt.compare(PASSWORD, data.passwordHash)).resolves.toBe(
        true,
      );
    });

    it('devuelve el usuario y un par de tokens válidos', async () => {
      users.findByEmailWithPassword.mockResolvedValue(null);
      users.create.mockResolvedValue(buildUser());

      const result = await service.register(dto);

      expect(result.user).toEqual(buildUser());
      expect(verifyAccess(result.accessToken)).toMatchObject({
        sub: USER_ID,
        role: Role.CUSTOMER,
        type: 'access',
      });
      expect(verifyRefresh(result.refreshToken)).toMatchObject({
        sub: USER_ID,
        type: 'refresh',
      });
    });

    it('rechaza un email ya registrado sin crear nada', async () => {
      users.findByEmailWithPassword.mockResolvedValue(buildUser());

      await expect(service.register(dto)).rejects.toThrow(ConflictException);
      expect(users.create).not.toHaveBeenCalled();
    });
  });

  describe('tokens', () => {
    beforeEach(() => {
      users.findByEmailWithPassword.mockResolvedValue(null);
      users.create.mockResolvedValue(buildUser());
    });

    it('firma con HS256 y los vencimientos configurados', async () => {
      const { accessToken, refreshToken } = await service.register({
        email: 'ana@example.com',
        password: PASSWORD,
        firstName: 'Ana',
        lastName: 'García',
      });

      const access = verifyAccess(accessToken);
      const refresh = verifyRefresh(refreshToken);
      expect(access.exp - access.iat).toBe(env.JWT_ACCESS_EXPIRES_IN);
      expect(refresh.exp - refresh.iat).toBe(env.JWT_REFRESH_EXPIRES_IN);
      expect(jwt.decode(accessToken, { complete: true })).toMatchObject({
        header: { alg: 'HS256' },
      });
    });

    it('usa secretos distintos para cada tipo de token', async () => {
      const { accessToken, refreshToken } = await service.register({
        email: 'ana@example.com',
        password: PASSWORD,
        firstName: 'Ana',
        lastName: 'García',
      });

      expect(() => verifyRefresh(accessToken)).toThrow();
      expect(() => verifyAccess(refreshToken)).toThrow();
    });

    it('no incluye el rol en el refresh token', async () => {
      const { refreshToken } = await service.register({
        email: 'ana@example.com',
        password: PASSWORD,
        firstName: 'Ana',
        lastName: 'García',
      });

      expect(verifyRefresh(refreshToken)).not.toHaveProperty('role');
    });
  });

  describe('login', () => {
    let storedUser: ReturnType<typeof buildUser> & { passwordHash: string };

    beforeEach(async () => {
      storedUser = {
        ...buildUser(),
        passwordHash: await bcrypt.hash(PASSWORD, 4),
      };
    });

    it('devuelve tokens y el usuario sin el hash si las credenciales son correctas', async () => {
      users.findByEmailWithPassword.mockResolvedValue(storedUser);

      const result = await service.login({
        email: 'ana@example.com',
        password: PASSWORD,
      });

      expect(result.user).toEqual(buildUser());
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(verifyAccess(result.accessToken)).toMatchObject({
        sub: USER_ID,
        type: 'access',
      });
    });

    it('rechaza una contraseña incorrecta', async () => {
      users.findByEmailWithPassword.mockResolvedValue(storedUser);

      await expect(
        service.login({ email: 'ana@example.com', password: 'otraClave999' }),
      ).rejects.toThrow(
        new UnauthorizedException('Email o contraseña incorrectos'),
      );
    });

    it('rechaza un email inexistente con el mismo mensaje, comparando igual contra un hash', async () => {
      users.findByEmailWithPassword.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nadie@example.com', password: PASSWORD }),
      ).rejects.toThrow(
        new UnauthorizedException('Email o contraseña incorrectos'),
      );
      // Se compara contra el hash descartable: el login tarda lo mismo exista o no la cuenta.
      expect(bcrypt.compare).toHaveBeenCalledTimes(1);
      expect(bcrypt.compare).toHaveBeenCalledWith(
        PASSWORD,
        expect.stringMatching(/^\$2b\$04\$/),
      );
    });
  });

  describe('refresh', () => {
    const signRefresh = (payload: object, options: object = {}) =>
      jwt.sign(payload, {
        secret: env.JWT_REFRESH_SECRET,
        expiresIn: 600,
        ...options,
      });

    it('devuelve un par nuevo leyendo el usuario actual de la base', async () => {
      users.findById.mockResolvedValue(buildUser({ role: Role.ADMIN }));

      const result = await service.refresh(
        signRefresh({ sub: USER_ID, type: 'refresh' }),
      );

      expect(users.findById).toHaveBeenCalledWith(USER_ID);
      // El rol nuevo se refleja en el access token.
      expect(verifyAccess(result.accessToken)).toMatchObject({
        role: Role.ADMIN,
      });
    });

    it.each([
      [
        'un access token',
        () =>
          jwt.sign(
            { sub: USER_ID, role: Role.CUSTOMER, type: 'access' },
            { secret: env.JWT_ACCESS_SECRET },
          ),
      ],
      [
        'el secreto de refresh con type access',
        () => signRefresh({ sub: USER_ID, type: 'access' }),
      ],
      ['un token sin type', () => signRefresh({ sub: USER_ID })],
      [
        'un token vencido',
        () =>
          jwt.sign(
            {
              sub: USER_ID,
              type: 'refresh',
              exp: Math.floor(Date.now() / 1000) - 10,
            },
            { secret: env.JWT_REFRESH_SECRET },
          ),
      ],
      [
        'un token firmado con HS512',
        () =>
          signRefresh(
            { sub: USER_ID, type: 'refresh' },
            { algorithm: 'HS512' },
          ),
      ],
    ])('rechaza %s', async (_case, buildToken) => {
      await expect(service.refresh(buildToken())).rejects.toThrow(
        new UnauthorizedException('Refresh token inválido o vencido'),
      );
      expect(users.findById).not.toHaveBeenCalled();
    });

    it('rechaza el refresh de un usuario que ya no existe', async () => {
      users.findById.mockResolvedValue(null);

      await expect(
        service.refresh(signRefresh({ sub: USER_ID, type: 'refresh' })),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('getProfile', () => {
    it('devuelve el usuario', async () => {
      users.findById.mockResolvedValue(buildUser());

      await expect(service.getProfile(USER_ID)).resolves.toEqual(buildUser());
    });

    it('responde 401 si la cuenta ya no existe', async () => {
      users.findById.mockResolvedValue(null);

      await expect(service.getProfile(USER_ID)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });
});
