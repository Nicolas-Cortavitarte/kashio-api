import { UserRole } from '@prisma/client';
import type { AuthenticatedUserProfile } from '../../auth/auth.types';
import { UserPolicy } from './user.policy';

describe('UserPolicy', () => {
  const policy = new UserPolicy();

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

  it('allows ADMIN to create, list, and read users', () => {
    expect(policy.create(adminUser)).toBe(true);
    expect(policy.list(adminUser)).toBe(true);
    expect(policy.read(adminUser)).toBe(true);
  });

  it('denies SELLER from creating, listing, or reading users', () => {
    expect(policy.create(sellerUser)).toBe(false);
    expect(policy.list(sellerUser)).toBe(false);
    expect(policy.read(sellerUser)).toBe(false);
  });

  it('denies unauthenticated users (null)', () => {
    expect(policy.create(null)).toBe(false);
    expect(policy.list(null)).toBe(false);
    expect(policy.read(null)).toBe(false);
  });
});
