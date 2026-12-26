import { Policy } from '@nestjs/authorization';
import { UserRole } from '@prisma/client';
import type { AuthenticatedUserProfile } from '../../auth/auth.types';

@Policy()
export class CashRegisterPolicy {
  open(user: AuthenticatedUserProfile | null): boolean {
    return user?.role === UserRole.ADMIN || user?.role === UserRole.SELLER;
  }

  close(user: AuthenticatedUserProfile | null): boolean {
    return user?.role === UserRole.ADMIN || user?.role === UserRole.SELLER;
  }

  readCurrent(user: AuthenticatedUserProfile | null): boolean {
    return user?.role === UserRole.ADMIN || user?.role === UserRole.SELLER;
  }

  readHistory(user: AuthenticatedUserProfile | null): boolean {
    return user?.role === UserRole.ADMIN;
  }
}
