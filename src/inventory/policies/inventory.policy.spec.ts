import { UserRole } from '@prisma/client';
import type { AuthenticatedUserProfile } from '../../auth/auth.types';
import { InventoryPolicy } from './inventory.policy';

describe('InventoryPolicy', () => {
  const policy = new InventoryPolicy();

  const adminUser: AuthenticatedUserProfile = {
    id: '11111111-1111-4111-8111-111111111111',
    fullName: 'Admin User',
    email: 'admin@soucode.pe',
    role: UserRole.ADMIN,
    isActive: true,
    createdAt: new Date(),
  };

  const sellerUser: AuthenticatedUserProfile = {
    id: '22222222-2222-4222-8222-222222222222',
    fullName: 'Seller User',
    email: 'seller@soucode.pe',
    role: UserRole.SELLER,
    isActive: true,
    createdAt: new Date(),
  };

  it('allows ADMIN to read and create inventory movements', () => {
    expect(policy.read(adminUser)).toBe(true);
    expect(policy.create(adminUser)).toBe(true);
  });

  it('allows SELLER to read inventory but denies manual mutations', () => {
    expect(policy.read(sellerUser)).toBe(true);
    expect(policy.create(sellerUser)).toBe(false);
  });

  it('denies unauthenticated users (null)', () => {
    expect(policy.read(null)).toBe(false);
    expect(policy.create(null)).toBe(false);
  });
});
