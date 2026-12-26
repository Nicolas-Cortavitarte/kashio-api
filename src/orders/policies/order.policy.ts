import { Policy } from '@nestjs/authorization';
import { UserRole } from '@prisma/client';
import type { AuthenticatedUserProfile } from '../../auth/auth.types';

@Policy()
export class OrderPolicy {
  read(user: AuthenticatedUserProfile | null): boolean {
    return user?.role === UserRole.ADMIN || user?.role === UserRole.SELLER;
  }

  confirm(user: AuthenticatedUserProfile | null): boolean {
    return user?.role === UserRole.ADMIN || user?.role === UserRole.SELLER;
  }

  deliver(user: AuthenticatedUserProfile | null): boolean {
    return user?.role === UserRole.ADMIN || user?.role === UserRole.SELLER;
  }

  cancel(user: AuthenticatedUserProfile | null): boolean {
    return user?.role === UserRole.ADMIN || user?.role === UserRole.SELLER;
  }
}
