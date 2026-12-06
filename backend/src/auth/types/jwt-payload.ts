import { Role } from '../../../generated/prisma/enums';

export type AccessTokenPayload = {
  sub: string;
  role: Role;
  type: 'access';
};

export type RefreshTokenPayload = {
  sub: string;
  type: 'refresh';
};
