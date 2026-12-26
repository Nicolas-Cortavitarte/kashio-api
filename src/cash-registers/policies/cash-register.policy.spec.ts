import { UserRole } from '@prisma/client';
import type { AuthenticatedUserProfile } from '../../auth/auth.types';
import { CashRegisterPolicy } from './cash-register.policy';

describe('CashRegisterPolicy', () => {
  const policy = new CashRegisterPolicy();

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

  it('allows ADMIN full access to cash registers', () => {
    expect(policy.open(adminUser)).toBe(true);
    expect(policy.close(adminUser)).toBe(true);
    expect(policy.readCurrent(adminUser)).toBe(true);
    expect(policy.readHistory(adminUser)).toBe(true);
  });

  it('allows SELLER to open, close, and read current register, but not history', () => {
    expect(policy.open(sellerUser)).toBe(true);
    expect(policy.close(sellerUser)).toBe(true);
    expect(policy.readCurrent(sellerUser)).toBe(true);
    expect(policy.readHistory(sellerUser)).toBe(false);
  });

  it('denies unauthenticated users (null)', () => {
    expect(policy.open(null)).toBe(false);
    expect(policy.close(null)).toBe(false);
    expect(policy.readCurrent(null)).toBe(false);
    expect(policy.readHistory(null)).toBe(false);
  });
});
