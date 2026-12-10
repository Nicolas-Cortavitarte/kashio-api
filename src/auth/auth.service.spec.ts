import { UnauthorizedException } from '@nestjs/common';
import type { TokenService } from '@nestjs/authentication';
import { UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import type { AuthUserRecord, UsersRepository } from '../users/users.repository';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let repository: {
    findAuthRecordByEmail: jest.Mock;
  };
  let tokenService: {
    issue: jest.Mock;
  };
  let validPasswordHash: string;

  const buildAuthUser = (
    overrides: Partial<AuthUserRecord> = {},
  ): AuthUserRecord => ({
    id: '11111111-1111-4111-8111-111111111111',
    fullName: 'Admin SouCode',
    email: 'admin@soucode.pe',
    passwordHash: validPasswordHash,
    role: UserRole.ADMIN,
    isActive: true,
    deletedAt: null,
    createdAt: new Date('2026-12-10T00:00:00.000Z'),
    ...overrides,
  });

  beforeAll(async () => {
    validPasswordHash = await argon2.hash('CorrectPass123!');
  });

  beforeEach(() => {
    repository = {
      findAuthRecordByEmail: jest.fn(),
    };
    tokenService = {
      issue: jest.fn(),
    };

    service = new AuthService(
      repository as unknown as UsersRepository,
      tokenService as unknown as TokenService,
    );
  });

  it('issues JWT access token for active user with valid credentials', async () => {
    const authUser = buildAuthUser();
    repository.findAuthRecordByEmail.mockResolvedValue(authUser);
    tokenService.issue.mockResolvedValue({
      accessToken: 'signed.jwt.token',
      expiresIn: 86400,
    });

    const result = await service.login({
      email: 'admin@soucode.pe',
      password: 'CorrectPass123!',
    });

    expect(tokenService.issue).toHaveBeenCalledWith(authUser.id, {
      method: 'password',
      claims: { role: UserRole.ADMIN },
    });
    expect(result.accessToken).toBe('signed.jwt.token');
    expect(result.expiresIn).toBe(86400);
    expect(result.user.email).toBe('admin@soucode.pe');
    expect(
      (result.user as unknown as Record<string, unknown>).passwordHash,
    ).toBeUndefined();
  });

  it('throws UnauthorizedException when email is not found', async () => {
    repository.findAuthRecordByEmail.mockResolvedValue(null);

    await expect(
      service.login({
        email: 'missing@soucode.pe',
        password: 'CorrectPass123!',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(tokenService.issue).not.toHaveBeenCalled();
  });

  it('throws UnauthorizedException when password is incorrect', async () => {
    repository.findAuthRecordByEmail.mockResolvedValue(buildAuthUser());

    await expect(
      service.login({
        email: 'admin@soucode.pe',
        password: 'WrongPassword!',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(tokenService.issue).not.toHaveBeenCalled();
  });

  it('throws UnauthorizedException when user is inactive', async () => {
    repository.findAuthRecordByEmail.mockResolvedValue(
      buildAuthUser({ isActive: false }),
    );

    await expect(
      service.login({
        email: 'admin@soucode.pe',
        password: 'CorrectPass123!',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(tokenService.issue).not.toHaveBeenCalled();
  });

  it('throws UnauthorizedException when user is soft-deleted', async () => {
    repository.findAuthRecordByEmail.mockResolvedValue(
      buildAuthUser({ deletedAt: new Date() }),
    );

    await expect(
      service.login({
        email: 'admin@soucode.pe',
        password: 'CorrectPass123!',
      }),
    ).rejects.toThrow(UnauthorizedException);

    expect(tokenService.issue).not.toHaveBeenCalled();
  });
});
