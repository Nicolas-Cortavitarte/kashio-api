import type { ConfigService } from '@nestjs/config';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import { AUTH_COOKIE_NAME } from './auth-cookie.util';
import { AuthController } from './auth.controller';
import type { AuthService } from './auth.service';
import type { AuthenticatedUserProfile } from './auth.types';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: { login: jest.Mock };
  let configService: { get: jest.Mock };
  let response: { cookie: jest.Mock; clearCookie: jest.Mock };

  beforeEach(() => {
    authService = {
      login: jest.fn(),
    };
    configService = {
      get: jest.fn((key: string) => {
        if (key === 'NODE_ENV') return 'production';
        if (key === 'COOKIE_SAME_SITE') return 'none';
        return undefined;
      }),
    };
    response = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    };
    controller = new AuthController(
      authService as unknown as AuthService,
      configService as unknown as ConfigService,
    );
  });

  it('delegates login to AuthService and sets an HttpOnly cookie', async () => {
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

    const result = await controller.login(
      { email: 'admin@soucode.pe', password: 'Password123!' },
      response as unknown as Response,
    );

    expect(authService.login).toHaveBeenCalledWith({
      email: 'admin@soucode.pe',
      password: 'Password123!',
    });
    expect(response.cookie).toHaveBeenCalledWith(
      AUTH_COOKIE_NAME,
      'jwt-token',
      {
        httpOnly: true,
        sameSite: 'none',
        secure: true,
        path: '/',
        maxAge: 86400000,
      },
    );
    expect(result).toEqual(expected);
  });

  it('clears HttpOnly cookie on logout with matching attributes', () => {
    controller.logout(response as unknown as Response);

    expect(response.clearCookie).toHaveBeenCalledWith(AUTH_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'none',
      secure: true,
      path: '/',
    });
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
