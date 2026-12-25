import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserRole, type Category } from '@prisma/client';
import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../app.module';
import { PrismaService } from '../prisma/prisma.service';

describe('Categories Integration', () => {
  let app: INestApplication<App>;
  let adminToken: string;
  let sellerToken: string;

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

  const sampleCategory: Category = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'Zapatillas Urbanas',
    slug: 'zapatillas-urbanas',
    createdAt: new Date('2026-12-10T00:00:00.000Z'),
    updatedAt: new Date('2026-12-10T00:00:00.000Z'),
  };

  const prismaMock = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    user: {
      findUnique: jest.fn(),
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
    },
    category: {
      findMany: jest.fn().mockResolvedValue([sampleCategory]),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    product: {
      count: jest.fn(),
    },
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'soucode-test-secret-key-at-least-32-chars!!';
    process.env.JWT_EXPIRES_IN = '1h';

    const adminHash = await argon2.hash('AdminPass123!');
    const sellerHash = await argon2.hash('SellerPass123!');

    prismaMock.user.findUnique.mockImplementation(
      ({ where }: { where: { email?: string } }) => {
        if (where.email === adminRecord.email) {
          return Promise.resolve({ ...adminRecord, passwordHash: adminHash });
        }
        if (where.email === sellerRecord.email) {
          return Promise.resolve({ ...sellerRecord, passwordHash: sellerHash });
        }
        return Promise.resolve(null);
      },
    );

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

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: adminRecord.email, password: 'AdminPass123!' })
      .expect(200);
    adminToken = adminLogin.body.accessToken as string;

    const sellerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: sellerRecord.email, password: 'SellerPass123!' })
      .expect(200);
    sellerToken = sellerLogin.body.accessToken as string;
  });

  beforeEach(() => {
    prismaMock.category.findMany.mockResolvedValue([sampleCategory]);
    prismaMock.category.findUnique.mockReset();
    prismaMock.category.findFirst.mockReset();
    prismaMock.category.create.mockReset();
    prismaMock.category.update.mockReset();
    prismaMock.category.delete.mockReset();
    prismaMock.product.count.mockReset();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('allows public GET /api/v1/categories without authentication', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/categories')
      .expect(200);

    expect(res.body).toHaveLength(1);
    expect(res.body[0].slug).toBe('zapatillas-urbanas');
  });

  it('rejects unauthenticated and SELLER mutations with 401 and 403', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/categories')
      .send({ name: 'Polos' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ name: 'Polos' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/categories/${sampleCategory.id}`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ name: 'Polos' })
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/api/v1/categories/${sampleCategory.id}`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .expect(403);
  });

  it('validates DTOs and UUID params on ADMIN requests (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Polos', slug: 'Invalid Slug!' })
      .expect(400);

    await request(app.getHttpServer())
      .patch('/api/v1/categories/not-a-uuid')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Polos' })
      .expect(400);
  });

  it('allows ADMIN to create, update, and delete a category', async () => {
    prismaMock.category.findFirst.mockResolvedValueOnce(null);
    prismaMock.category.create.mockResolvedValueOnce({
      ...sampleCategory,
      name: 'Polos Oversize',
      slug: 'polos-oversize',
    });

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Polos Oversize' })
      .expect(201);

    expect(createRes.body.slug).toBe('polos-oversize');

    prismaMock.category.findUnique.mockResolvedValueOnce(sampleCategory);
    prismaMock.category.findFirst.mockResolvedValueOnce(null);
    prismaMock.category.update.mockResolvedValueOnce({
      ...sampleCategory,
      name: 'Zapatillas Running',
      slug: 'zapatillas-running',
    });

    const patchRes = await request(app.getHttpServer())
      .patch(`/api/v1/categories/${sampleCategory.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Zapatillas Running' })
      .expect(200);

    expect(patchRes.body.name).toBe('Zapatillas Running');
    expect(patchRes.body.slug).toBe('zapatillas-running');

    prismaMock.category.findUnique.mockResolvedValueOnce(sampleCategory);
    prismaMock.product.count.mockResolvedValueOnce(0);
    prismaMock.category.delete.mockResolvedValueOnce(sampleCategory);

    const deleteRes = await request(app.getHttpServer())
      .delete(`/api/v1/categories/${sampleCategory.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(deleteRes.body.id).toBe(sampleCategory.id);
  });
});
