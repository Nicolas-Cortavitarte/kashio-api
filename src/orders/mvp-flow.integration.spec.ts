import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  CashRegisterStatus,
  DeliveryType,
  OrderStatus,
  PaymentMethod,
  Prisma,
  UserRole,
} from '@prisma/client';
import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../app.module';
import { PrismaExceptionFilter } from '../common/filters/prisma-exception.filter';
import { PrismaService } from '../prisma/prisma.service';

describe('MVP Critical Flow Integration', () => {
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

  const productId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const variantId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const registerId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  const orderId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

  const publicProduct = {
    id: productId,
    categoryId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'Nike Air Force 1',
    slug: 'nike-air-force-1',
    description: 'Classic sneakers',
    basePrice: new Prisma.Decimal('399.90'),
    isActive: true,
    createdAt: new Date('2026-12-20T00:00:00.000Z'),
    updatedAt: new Date('2026-12-20T00:00:00.000Z'),
  };

  const adminProduct = {
    ...publicProduct,
    costPrice: new Prisma.Decimal('220.00'),
  };

  const publicVariant = {
    id: variantId,
    productId,
    sku: 'NK-AF1-42-WHT',
    size: '42',
    color: 'White',
    stock: 5,
    priceOverride: null,
    createdAt: new Date('2026-12-20T00:00:00.000Z'),
    updatedAt: new Date('2026-12-20T00:00:00.000Z'),
  };

  const sampleOrder = {
    id: orderId,
    orderCode: 'SC-A3F91C2B',
    customerName: 'Juan Pérez',
    customerPhone: '999888777',
    deliveryType: DeliveryType.STORE_PICKUP,
    deliveryZone: null,
    shippingCost: new Prisma.Decimal('0.00'),
    paymentMethod: PaymentMethod.YAPE,
    status: OrderStatus.PENDING,
    totalAmount: new Prisma.Decimal('399.90'),
    confirmedById: null,
    cashRegisterId: null,
    createdAt: new Date('2026-12-26T17:00:00.000Z'),
    updatedAt: new Date('2026-12-26T17:00:00.000Z'),
    items: [
      {
        id: '99999999-9999-4999-8999-999999999999',
        variantId,
        quantity: 1,
        unitPrice: new Prisma.Decimal('399.90'),
        variant: {
          sku: 'NK-AF1-42-WHT',
          size: '42',
          color: 'White',
          product: { name: 'Nike Air Force 1', slug: 'nike-air-force-1' },
        },
      },
    ],
  };

  const txMock = {
    $queryRaw: jest.fn(),
    cashRegister: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    orderItem: { findMany: jest.fn() },
    productVariant: { update: jest.fn() },
    inventoryMovement: { create: jest.fn() },
    order: { update: jest.fn() },
  };

  const prismaMock = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $transaction: jest.fn((cb: (tx: typeof txMock) => unknown) => cb(txMock)),
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn(({ where }: { where: { id?: string } }) => {
        if (where.id === adminRecord.id) {
          const { deletedAt: _, ...safe } = adminRecord;
          return Promise.resolve(safe);
        }
        if (where.id === sellerRecord.id) {
          const { deletedAt: _, ...safe } = sellerRecord;
          return Promise.resolve(safe);
        }
        return Promise.resolve(null);
      }),
    },
    product: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
    },
    productVariant: {
      findMany: jest.fn(),
    },
    order: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    },
    cashRegister: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
    },
    inventoryMovement: {
      findMany: jest.fn(),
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
    app.useGlobalFilters(new PrismaExceptionFilter());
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
    jest.clearAllMocks();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('hides costPrice on public products and enforces route ordering on /products/admin', async () => {
    prismaMock.product.findMany.mockResolvedValueOnce([publicProduct]);
    prismaMock.product.count.mockResolvedValueOnce(1);

    const pubRes = await request(app.getHttpServer())
      .get('/api/v1/products')
      .expect(200);

    expect(pubRes.body.data[0].costPrice).toBeUndefined();
    expect(pubRes.body.data[0].basePrice).toBe(399.9);

    // Must hit @Can(ProductPolicy, 'readAdmin') -> 401/403, NOT :slug -> 404
    await request(app.getHttpServer())
      .get('/api/v1/products/admin')
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/products/admin')
      .set('Authorization', `Bearer ${sellerToken}`)
      .expect(403);

    prismaMock.product.findMany.mockResolvedValueOnce([adminProduct]);
    prismaMock.product.count.mockResolvedValueOnce(1);

    const adminRes = await request(app.getHttpServer())
      .get('/api/v1/products/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(adminRes.body.data[0].costPrice).toBe(220);
  });

  it('hides minStock on public variants list', async () => {
    prismaMock.product.findFirst.mockResolvedValueOnce(publicProduct);
    prismaMock.productVariant.findMany.mockResolvedValueOnce([publicVariant]);

    const res = await request(app.getHttpServer())
      .get(`/api/v1/products/${productId}/variants`)
      .expect(200);

    expect(res.body[0].minStock).toBeUndefined();
    expect(res.body[0].effectivePrice).toBe(399.9);
  });

  it('forbids SELLER from ADMIN-only inventory mutations and cash register history', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/inventory/movements')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        variantId,
        type: 'IN',
        quantity: 5,
        reason: 'Unauthorized restock',
      })
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/cash-registers')
      .set('Authorization', `Bearer ${sellerToken}`)
      .expect(403);
  });

  it('rejects client-supplied price/shipping fields on public POST /orders (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .send({
        customerName: 'Attacker',
        customerPhone: '999888777',
        deliveryType: 'STORE_PICKUP',
        paymentMethod: 'YAPE',
        unitPrice: 1,
        totalAmount: 1,
        items: [{ variantId, quantity: 1 }],
      })
      .expect(400);
  });

  it('routes GET /orders/track/:orderCode before /:id and hides staff fields', async () => {
    prismaMock.order.findFirst.mockResolvedValueOnce(sampleOrder);

    const res = await request(app.getHttpServer())
      .get('/api/v1/orders/track/SC-A3F91C2B?phone=999888777')
      .expect(200);

    expect(res.body.orderCode).toBe('SC-A3F91C2B');
    expect(res.body.id).toBeUndefined();
    expect(res.body.customerPhone).toBeUndefined();
    expect(res.body.confirmedById).toBeUndefined();
    expect(res.body.cashRegisterId).toBeUndefined();
  });

  it('allows SELLER to confirm a PENDING order when a cash register is open', async () => {
    txMock.$queryRaw
      .mockResolvedValueOnce([
        { id: orderId, order_code: 'SC-A3F91C2B', status: OrderStatus.PENDING },
      ])
      .mockResolvedValueOnce([{ id: variantId, sku: 'NK-AF1-42-WHT', stock: 5 }]);
    txMock.cashRegister.findFirst.mockResolvedValueOnce({
      id: registerId,
      status: CashRegisterStatus.OPEN,
    });
    txMock.orderItem.findMany.mockResolvedValueOnce([{ variantId, quantity: 1 }]);
    txMock.productVariant.update.mockResolvedValueOnce({});
    txMock.inventoryMovement.create.mockResolvedValueOnce({});
    txMock.order.update.mockResolvedValueOnce({
      ...sampleOrder,
      status: OrderStatus.CONFIRMED,
      confirmedById: sellerRecord.id,
      cashRegisterId: registerId,
    });

    const res = await request(app.getHttpServer())
      .post(`/api/v1/orders/${orderId}/confirm`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .expect(201);

    expect(res.body.status).toBe(OrderStatus.CONFIRMED);
    expect(res.body.cashRegisterId).toBe(registerId);
  });

  it('translates unhandled Prisma P2002 errors into 409 Conflict via PrismaExceptionFilter', async () => {
    prismaMock.order.findFirst.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '6.19.3',
      }),
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/orders/track/SC-A3F91C2B?phone=999888777')
      .expect(409);

    expect(res.body.statusCode).toBe(409);
  });
});
