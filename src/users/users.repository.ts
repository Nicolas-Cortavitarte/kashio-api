import { Injectable } from '@nestjs/common';
import type { UserRole } from '@prisma/client';
import type { AuthenticatedUserProfile } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';

export interface AuthUserRecord extends AuthenticatedUserProfile {
  passwordHash: string;
  deletedAt: Date | null;
}

const SAFE_USER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
} as const;

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAuthRecordByEmail(email: string): Promise<AuthUserRecord | null> {
    return this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: {
        ...SAFE_USER_SELECT,
        passwordHash: true,
        deletedAt: true,
      },
    });
  }

  findActiveById(id: string): Promise<AuthenticatedUserProfile | null> {
    return this.prisma.user.findFirst({
      where: {
        id,
        isActive: true,
        deletedAt: null,
      },
      select: SAFE_USER_SELECT,
    });
  }

  findById(id: string): Promise<AuthenticatedUserProfile | null> {
    return this.prisma.user.findFirst({
      where: {
        id,
        deletedAt: null,
      },
      select: SAFE_USER_SELECT,
    });
  }

  findByEmail(email: string): Promise<AuthenticatedUserProfile | null> {
    return this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: SAFE_USER_SELECT,
    });
  }

  findAllActive(): Promise<AuthenticatedUserProfile[]> {
    return this.prisma.user.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
      select: SAFE_USER_SELECT,
    });
  }

  create(data: {
    fullName: string;
    email: string;
    passwordHash: string;
    role: UserRole;
  }): Promise<AuthenticatedUserProfile> {
    return this.prisma.user.create({
      data,
      select: SAFE_USER_SELECT,
    });
  }
}
