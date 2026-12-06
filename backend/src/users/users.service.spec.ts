import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

const USER_ID = '8b2f6a3e-1c4d-4e5f-9a7b-0c1d2e3f4a5b';

function createPrismaMock() {
  return {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };
}

describe('UsersService', () => {
  let service: UsersService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();

    const moduleRef = await Test.createTestingModule({
      providers: [UsersService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = moduleRef.get(UsersService);
  });

  describe('findByEmailWithPassword', () => {
    it('busca por email normalizado e incluye el hash', async () => {
      await service.findByEmailWithPassword('  Ana@Example.COM ');

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'ana@example.com' },
      });
    });
  });

  describe('findById', () => {
    it('busca por id sin incluir el hash de la contraseña', async () => {
      await service.findById(USER_ID);

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: USER_ID },
        omit: { passwordHash: true },
      });
    });

    it('devuelve null si el usuario no existe', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.findById(USER_ID)).resolves.toBeNull();
    });
  });

  describe('create', () => {
    it('guarda el email normalizado, sin rol y sin devolver el hash', async () => {
      await service.create({
        email: ' Ana@Example.com',
        passwordHash: '$2b$10$hash',
        firstName: 'Ana',
        lastName: 'García',
      });

      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          email: 'ana@example.com',
          passwordHash: '$2b$10$hash',
          firstName: 'Ana',
          lastName: 'García',
        },
        omit: { passwordHash: true },
      });
    });
  });
});
