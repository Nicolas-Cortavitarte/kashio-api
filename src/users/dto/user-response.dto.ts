import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { AuthenticatedUserProfile } from '../../auth/auth.types';

export class UserResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Maria Perez' })
  fullName: string;

  @ApiProperty({ example: 'seller@soucode.pe' })
  email: string;

  @ApiProperty({ enum: UserRole, example: UserRole.SELLER })
  role: UserRole;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiProperty({ example: '2026-12-10T02:00:00.000Z' })
  createdAt: Date;

  static fromProfile(user: AuthenticatedUserProfile): UserResponseDto {
    const dto = new UserResponseDto();
    dto.id = user.id;
    dto.fullName = user.fullName;
    dto.email = user.email;
    dto.role = user.role;
    dto.isActive = user.isActive;
    dto.createdAt = user.createdAt;
    return dto;
  }
}
