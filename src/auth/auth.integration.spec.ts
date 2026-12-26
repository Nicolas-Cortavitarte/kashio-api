import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserRole } from '@prisma/client';
import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../app.module';
import { PrismaService } from '../prisma/prisma.service';

describe('Auth & Authorization Integration', () => {
  let app: INestApplication<App>;
  let adminPasswordHash: string;
  let sellerPasswordHash: string;

  const adminRecord = {
    id: '11111111-1111-4111-8111-111111111111',
    fullName: 'SouCode Admin',
    email: 'admin@soucode.pe',
    role: UserRole.ADMIN,
    isActive: true,
    deletedAt: null,
    createdAt: new Date('2026-12-10T00:00:00.000Z'),
  };

  const sellerRecord = {
    id: '22222222-2222-4222-8222-222222222222',
    fullName: 'SouCode Seller',
    email: 'seller@soucode.pe',
    role: UserRole.SELLER,
    isActive: true,
    deletedAt: null,
    createdAt: new Date('2026-12-10T00:00:00.000Z'),
  };

  const prismaMock = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    user: {
      findUnique: jest.fn(({ where }: { where: { email?: string } }) => {
        if (where.email === adminRecord.email) {
          return Promise.resolve({
            ...adminRecord,
            passwordHash: adminPasswordHash,
          });
        }
        if (where.email === sellerRecord.email) {
          return Promise.resolve({
            ...sellerRecord,
            passwordHash: sellerPasswordHash,
          });
        }
        return Promise.resolve(null);
      }),
      findFirst: jest.fn(({ where }: { where: { id?: string } }) => {
        if (where.id === adminRecord.id) {
          const { deletedAt: _, ...safeAdmin } = adminRecord;
          return Promise.resolve(safeAdmin);
        }
        if (where.id === sellerRecord.id) {
          const { deletedAt: _, ...safeSeller } = sellerRecord;
          return Promise.resolve(safeSeller);
        }
        return Promise.resolve(null);
      }),
      findMany: jest.fn(() => {
        const { deletedAt: _a, ...safeAdmin } = adminRecord;
        const { deletedAt: _s, ...safeSeller } = sellerRecord;
        return Promise.resolve([safeAdmin, safeSeller]);
      }),
      create: jest.fn(),
    },
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'soucode-test-secret-key-at-least-32-chars!!';
    process.env.JWT_EXPIRES_IN = '1h';

    adminPasswordHash = await argon2.hash('AdminPass123!');
    sellerPasswordHash = await argon2.hash('SellerPass123!');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('allows public access to GET /api/v1/health without token', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(res.body.status).toBe('ok');
  });

  it('denies unauthenticated requests to /api/v1/auth/me and /api/v1/users with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
    await request(app.getHttpServer()).get('/api/v1/users').expect(401);
  });

  it('authenticates ADMIN and allows access to /api/v1/auth/me and /api/v1/users', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@soucode.pe', password: 'AdminPass123!' })
      .expect(200);

    expect(typeof loginRes.body.accessToken).toBe('string');
    expect(loginRes.body.user.passwordHash).toBeUndefined();

    const token = loginRes.body.accessToken as string;

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(meRes.body.email).toBe('admin@soucode.pe');
    expect(meRes.body.role).toBe(UserRole.ADMIN);

    const usersRes = await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(usersRes.body)).toBe(true);
    expect(usersRes.body).toHaveLength(2);
  });

  it('forbids SELLER from accessing ADMIN-only /api/v1/users with 403', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'seller@soucode.pe', password: 'SellerPass123!' })
      .expect(200);

    const sellerToken = loginRes.body.accessToken as string;

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${sellerToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${sellerToken}`)
      .expect(403);
  });

  it('sets an HttpOnly cookie on login, authenticates /auth/me via cookie, and clears it on logout', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'admin@soucode.pe', password: 'AdminPass123!' })
      .expect(200);

    const rawSetCookie = loginRes.headers['set-cookie'] as unknown;
    const setCookie = Array.isArray(rawSetCookie)
      ? (rawSetCookie as string[])
      : typeof rawSetCookie === 'string'
        ? [rawSetCookie]
        : [];
    expect(setCookie.length).toBeGreaterThan(0);
    expect(setCookie[0]).toContain('soucode_access_token=');
    expect(setCookie[0]).toContain('HttpOnly');

    const cookiePair = setCookie[0].split(';')[0];

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Cookie', cookiePair)
      .expect(200);

    expect(meRes.body.email).toBe('admin@soucode.pe');

    const logoutRes = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', cookiePair)
      .expect(204);

    const rawCleared = logoutRes.headers['set-cookie'] as unknown;
    const clearedCookie = Array.isArray(rawCleared)
      ? (rawCleared as string[])
      : typeof rawCleared === 'string'
        ? [rawCleared]
        : [];
    expect(clearedCookie[0]).toContain('soucode_access_token=');
    expect(clearedCookie[0]).toContain('Expires=Thu, 01 Jan 1970');
  });
});
