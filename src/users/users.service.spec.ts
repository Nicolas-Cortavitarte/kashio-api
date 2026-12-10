import { ConflictException, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import type { AuthenticatedUserProfile } from '../auth/auth.types';
import type { UsersRepository } from './users.repository';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
  let repository: {
    findByEmail: jest.Mock;
    findAllActive: jest.Mock;
    findById: jest.Mock;
    create: jest.Mock;
  };

  const sampleProfile: AuthenticatedUserProfile = {
    id: '11111111-1111-4111-8111-111111111111',
    fullName: 'Maria Perez',
    email: 'maria@soucode.pe',
    role: UserRole.SELLER,
    isActive: true,
    createdAt: new Date('2026-12-10T00:00:00.000Z'),
  };

  beforeEach(() => {
    repository = {
      findByEmail: jest.fn(),
      findAllActive: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
    };

    service = new UsersService(repository as unknown as UsersRepository);
  });

  it('creates a user with normalized email, argon2 hash, and default SELLER role', async () => {
    repository.findByEmail.mockResolvedValue(null);
    repository.create.mockImplementation(
      async (data: {
        fullName: string;
        email: string;
        passwordHash: string;
        role: UserRole;
      }) => ({
        ...sampleProfile,
        fullName: data.fullName,
        email: data.email,
        role: data.role,
      }),
    );

    const result = await service.create({
      fullName: '  Maria Perez  ',
      email: '  MARIA@SouCode.pe ',
      password: 'StrongPassword123!',
    });

    expect(repository.findByEmail).toHaveBeenCalledWith('maria@soucode.pe');
    expect(repository.create).toHaveBeenCalledTimes(1);

    const createPayload = repository.create.mock.calls[0][0] as {
      fullName: string;
      email: string;
      passwordHash: string;
      role: UserRole;
    };
    expect(createPayload.fullName).toBe('Maria Perez');
    expect(createPayload.email).toBe('maria@soucode.pe');
    expect(createPayload.role).toBe(UserRole.SELLER);
    expect(createPayload.passwordHash).toMatch(/^\$argon2/);
    await expect(
      argon2.verify(createPayload.passwordHash, 'StrongPassword123!'),
    ).resolves.toBe(true);

    expect(result).toEqual(sampleProfile);
    expect((result as unknown as Record<string, unknown>).passwordHash).toBeUndefined();
  });

  it('throws ConflictException when email already exists', async () => {
    repository.findByEmail.mockResolvedValue(sampleProfile);

    await expect(
      service.create({
        fullName: 'Maria Perez',
        email: 'maria@soucode.pe',
        password: 'StrongPassword123!',
      }),
    ).rejects.toThrow(ConflictException);

    expect(repository.create).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when user ID does not exist', async () => {
    repository.findById.mockResolvedValue(null);

    await expect(service.findById(sampleProfile.id)).rejects.toThrow(
      NotFoundException,
    );
  });
});
