import { Role } from '../../../generated/prisma/enums';

/** Lo que JwtStrategy deja en request.user para las rutas protegidas. */
export type AuthenticatedUser = {
  id: string;
  role: Role;
};
