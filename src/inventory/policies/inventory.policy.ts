import { Policy } from '@nestjs/authorization';
import { UserRole } from '@prisma/client';
import type { AuthenticatedUserProfile } from '../../auth/auth.types';

@Policy()
export class InventoryPolicy {
  read(user: AuthenticatedUserProfile | null): boolean {
    return user?.role === UserRole.ADMIN || user?.role === UserRole.SELLER;
  }

  create(user: AuthenticatedUserProfile | null): boolean {
    return user?.role === UserRole.ADMIN;
  }
}
