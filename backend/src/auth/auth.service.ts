import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import type { Env } from '../config/env.validation';
import { PublicUser, UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { AccessTokenPayload, RefreshTokenPayload } from './types/jwt-payload';

/** Costo de bcrypt: ~250 ms por hash. OWASP recomienda 10 como mínimo. */
export const BCRYPT_ROUNDS = 12;
const JWT_ALGORITHM = 'HS256';

export type AuthResult = {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
};

@Injectable()
export class AuthService {
  /**
   * Hash descartable para comparar cuando el email no existe:
   * así el login tarda lo mismo con y sin cuenta, y no revela qué emails están registrados.
   */
  private readonly dummyHash = bcrypt.hash(randomUUID(), BCRYPT_ROUNDS);

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async register({ password, ...data }: RegisterDto): Promise<AuthResult> {
    const existing = await this.usersService.findByEmailWithPassword(
      data.email,
    );
    if (existing) {
      throw new ConflictException('Ya existe una cuenta con ese email');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await this.usersService.create({ ...data, passwordHash });
    return this.buildAuthResult(user);
  }

  async login({ email, password }: LoginDto): Promise<AuthResult> {
    const user = await this.usersService.findByEmailWithPassword(email);
    const passwordMatches = await bcrypt.compare(
      password,
      user?.passwordHash ?? (await this.dummyHash),
    );

    if (!user || !passwordMatches) {
      throw new UnauthorizedException('Email o contraseña incorrectos');
    }

    const { passwordHash, ...publicUser } = user;
    return this.buildAuthResult(publicUser);
  }

  async refresh(refreshToken: string): Promise<AuthResult> {
    const payload = await this.verifyRefreshToken(refreshToken);

    // Se vuelve a leer el usuario: si cambió su rol o ya no existe, el refresh lo refleja.
    const user = await this.usersService.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('Refresh token inválido o vencido');
    }
    return this.buildAuthResult(user);
  }

  async getProfile(userId: string): Promise<PublicUser> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      // El token es válido, pero la cuenta ya no existe.
      throw new UnauthorizedException('Token de acceso inválido o vencido');
    }
    return user;
  }

  private async verifyRefreshToken(
    token: string,
  ): Promise<RefreshTokenPayload> {
    let payload: Partial<RefreshTokenPayload>;
    try {
      payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(token, {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
        algorithms: [JWT_ALGORITHM],
      });
    } catch {
      throw new UnauthorizedException('Refresh token inválido o vencido');
    }

    // Segunda barrera, además del secreto: el token tiene que ser de tipo refresh.
    if (payload.type !== 'refresh' || typeof payload.sub !== 'string') {
      throw new UnauthorizedException('Refresh token inválido o vencido');
    }
    return payload as RefreshTokenPayload;
  }

  private async buildAuthResult(user: PublicUser): Promise<AuthResult> {
    const accessPayload: AccessTokenPayload = {
      sub: user.id,
      role: user.role,
      type: 'access',
    };
    const refreshPayload: RefreshTokenPayload = {
      sub: user.id,
      type: 'refresh',
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: this.config.get('JWT_ACCESS_SECRET', { infer: true }),
        expiresIn: this.config.get('JWT_ACCESS_EXPIRES_IN', { infer: true }),
        algorithm: JWT_ALGORITHM,
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
        expiresIn: this.config.get('JWT_REFRESH_EXPIRES_IN', { infer: true }),
        algorithm: JWT_ALGORITHM,
      }),
    ]);

    return { accessToken, refreshToken, user };
  }
}
