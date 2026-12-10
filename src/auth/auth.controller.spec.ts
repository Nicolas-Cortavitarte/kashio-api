import { UserRole } from '@prisma/client';
import { AuthController } from './auth.controller';
import type { AuthService } from './auth.service';
import type { AuthenticatedUserProfile } from './auth.types';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: { login: jest.Mock };

  beforeEach(() => {
    authService = {
      login: jest.fn(),
    };
    controller = new AuthController(authService as unknown as AuthService);
  });

  it('delegates login to AuthService', async () => {
    const expected = {
      accessToken: 'jwt-token',
      expiresIn: 86400,
      user: {
        id: '11111111-1111-4111-8111-111111111111',
        fullName: 'Admin',
        email: 'admin@soucode.pe',
        role: UserRole.ADMIN,
        isActive: true,
        createdAt: new Date(),
      },
    };
    authService.login.mockResolvedValue(expected);

    const result = await controller.login({
      email: 'admin@soucode.pe',
      password: 'Password123!',
    });

    expect(authService.login).toHaveBeenCalledWith({
      email: 'admin@soucode.pe',
      password: 'Password123!',
    });
    expect(result).toEqual(expected);
  });

  it('returns safe profile from me endpoint', () => {
    const user: AuthenticatedUserProfile = {
      id: '11111111-1111-4111-8111-111111111111',
      fullName: 'Seller',
      email: 'seller@soucode.pe',
      role: UserRole.SELLER,
      isActive: true,
      createdAt: new Date('2026-12-10T00:00:00.000Z'),
    };

    const result = controller.me(user);

    expect(result).toEqual(user);
  });
});
