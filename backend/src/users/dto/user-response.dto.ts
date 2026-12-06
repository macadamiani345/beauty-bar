import { ApiProperty } from '@nestjs/swagger';
import { Role } from '../../../generated/prisma/enums';

export class UserResponseDto {
  /** @example "8b2f6a3e-1c4d-4e5f-9a7b-0c1d2e3f4a5b" */
  id: string;

  /** @example "ana@example.com" */
  email: string;

  /** @example "Ana" */
  firstName: string;

  /** @example "García" */
  lastName: string;

  @ApiProperty({ enum: Role, enumName: 'Role', example: Role.CUSTOMER })
  role: Role;

  createdAt: Date;

  updatedAt: Date;
}
