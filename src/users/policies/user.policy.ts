import { Policy } from '@nestjs/authorization';
import { UserRole } from '@prisma/client';
import type { AuthenticatedUserProfile } from '../../auth/auth.types';

@Policy()
export class UserPolicy {
  create(user: AuthenticatedUserProfile | null): boolean {
    return user?.role === UserRole.ADMIN;
  }

  list(user: AuthenticatedUserProfile | null): boolean {
    return user?.role === UserRole.ADMIN;
  }

  read(user: AuthenticatedUserProfile | null): boolean {
    return user?.role === UserRole.ADMIN;
  }
}
