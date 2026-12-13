import { UserRole } from '@prisma/client';
import type { AuthenticatedUserProfile } from '../../auth/auth.types';
import { CategoryPolicy } from './category.policy';

describe('CategoryPolicy', () => {
  const policy = new CategoryPolicy();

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

  it('allows ADMIN to create, update, and delete categories', () => {
    expect(policy.create(adminUser)).toBe(true);
    expect(policy.update(adminUser)).toBe(true);
    expect(policy.delete(adminUser)).toBe(true);
  });

  it('denies SELLER from creating, updating, or deleting categories', () => {
    expect(policy.create(sellerUser)).toBe(false);
    expect(policy.update(sellerUser)).toBe(false);
    expect(policy.delete(sellerUser)).toBe(false);
  });

  it('denies unauthenticated users (null)', () => {
    expect(policy.create(null)).toBe(false);
    expect(policy.update(null)).toBe(false);
    expect(policy.delete(null)).toBe(false);
  });
});
