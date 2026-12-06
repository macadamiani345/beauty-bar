import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Campos que nunca salen del servicio, salvo en findByEmailWithPassword. */
const omitPassword = { passwordHash: true } satisfies Prisma.UserOmit;

export type PublicUser = Prisma.UserGetPayload<{ omit: typeof omitPassword }>;

export type CreateUserData = {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
};

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Incluye passwordHash: usar solo para validar credenciales en el login.
   */
  findByEmailWithPassword(email: string) {
    return this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
    });
  }

  findById(id: string): Promise<PublicUser | null> {
    return this.prisma.user.findUnique({
      where: { id },
      omit: omitPassword,
    });
  }

  /** Siempre crea usuarios CUSTOMER: el rol no se acepta desde afuera. */
  create({ email, ...data }: CreateUserData): Promise<PublicUser> {
    return this.prisma.user.create({
      data: { ...data, email: normalizeEmail(email) },
      omit: omitPassword,
    });
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
