import { SetMetadata } from '@nestjs/common';
import { Role } from '../../../generated/prisma/enums';

export const ROLES_KEY = 'roles';

/** Roles que pueden usar la ruta. Lo aplica RolesGuard (usar a través de @Auth). */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
