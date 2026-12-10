import type { UserRole } from '@prisma/client';

export interface AuthenticatedUserProfile {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
}

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthenticatedUserProfile;
    refreshTokens: false;
  }
}
