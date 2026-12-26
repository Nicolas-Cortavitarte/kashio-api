import { UserRole } from '@prisma/client';
import type { AuthenticatedUserProfile } from '../../auth/auth.types';
import { OrderPolicy } from './order.policy';

describe('OrderPolicy', () => {
  const policy = new OrderPolicy();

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

  it('allows ADMIN and SELLER to read, confirm, deliver, and cancel orders', () => {
    for (const user of [adminUser, sellerUser]) {
      expect(policy.read(user)).toBe(true);
      expect(policy.confirm(user)).toBe(true);
      expect(policy.deliver(user)).toBe(true);
      expect(policy.cancel(user)).toBe(true);
    }
  });

  it('denies unauthenticated users (null)', () => {
    expect(policy.read(null)).toBe(false);
    expect(policy.confirm(null)).toBe(false);
    expect(policy.deliver(null)).toBe(false);
    expect(policy.cancel(null)).toBe(false);
  });
});
