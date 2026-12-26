import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import {
  DeliveryType,
  OrderStatus,
  PaymentMethod,
  Prisma,
} from '@prisma/client';
import type { OrderEntity } from './dto/order-response.dto';
import type { OrderRepository, VariantForCheckout } from './orders.repository';
import { OrderService } from './orders.service';

describe('OrderService', () => {
  const variantA: VariantForCheckout = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    sku: 'NK-AF1-42-WHT',
    stock: 5,
    priceOverride: null,
    product: { basePrice: new Prisma.Decimal('399.90') },
  };

  const variantB: VariantForCheckout = {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    sku: 'NK-AF1-43-BLK',
    stock: 3,
    priceOverride: new Prisma.Decimal('420.00'),
    product: { basePrice: new Prisma.Decimal('399.90') },
  };

  const sampleOrder: OrderEntity = {
    id: '550e8400-e29b-41d4-a716-446655440070',
    orderCode: 'SC-A3F91C2B',
    customerName: 'Juan Pérez',
    customerPhone: '999888777',
    deliveryType: DeliveryType.DELIVERY,
    deliveryZone: 'Miraflores, Lima',
    shippingCost: new Prisma.Decimal('12.50'),
    paymentMethod: PaymentMethod.YAPE,
    status: OrderStatus.PENDING,
    totalAmount: new Prisma.Decimal('832.40'),
    confirmedById: null,
    cashRegisterId: null,
    createdAt: new Date('2026-12-26T17:00:00.000Z'),
    updatedAt: new Date('2026-12-26T17:00:00.000Z'),
    items: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        variantId: variantA.id,
        quantity: 1,
        unitPrice: new Prisma.Decimal('399.90'),
        variant: {
          sku: variantA.sku,
          size: '42',
          color: 'White',
          product: { name: 'Nike Air Force 1', slug: 'nike-air-force-1' },
        },
      },
    ],
  };

  let repository: {
    findMany: jest.Mock;
    findById: jest.Mock;
    findByCodeAndPhone: jest.Mock;
    findActiveVariantsForCheckout: jest.Mock;
    createPendingOrder: jest.Mock;
    confirmOrder: jest.Mock;
    deliverOrder: jest.Mock;
    cancelOrder: jest.Mock;
  };
  let configService: { get: jest.Mock };
  let service: OrderService;

  beforeEach(() => {
    repository = {
      findMany: jest.fn(),
      findById: jest.fn(),
      findByCodeAndPhone: jest.fn(),
      findActiveVariantsForCheckout: jest.fn(),
      createPendingOrder: jest.fn(),
      confirmOrder: jest.fn(),
      deliverOrder: jest.fn(),
      cancelOrder: jest.fn(),
    };
    configService = {
      get: jest.fn().mockReturnValue('12.50'),
    };

    service = new OrderService(
      repository as unknown as OrderRepository,
      configService as unknown as ConfigService,
    );
  });

  it('rejects duplicate variantId in order items', async () => {
    await expect(
      service.createPublicOrder({
        customerName: 'Juan',
        customerPhone: '999888777',
        deliveryType: DeliveryType.STORE_PICKUP,
        paymentMethod: PaymentMethod.YAPE,
        items: [
          { variantId: variantA.id, quantity: 1 },
          { variantId: variantA.id, quantity: 2 },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(repository.createPendingOrder).not.toHaveBeenCalled();
  });

  it('requires deliveryZone for DELIVERY orders', async () => {
    await expect(
      service.createPublicOrder({
        customerName: 'Juan',
        customerPhone: '999888777',
        deliveryType: DeliveryType.DELIVERY,
        paymentMethod: PaymentMethod.YAPE,
        items: [{ variantId: variantA.id, quantity: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('computes shippingCost=0 for STORE_PICKUP and hides internal staff fields on public response', async () => {
    repository.findActiveVariantsForCheckout.mockResolvedValue([variantA]);
    repository.createPendingOrder.mockResolvedValue({
      ...sampleOrder,
      deliveryType: DeliveryType.STORE_PICKUP,
      deliveryZone: null,
      shippingCost: new Prisma.Decimal('0.00'),
      totalAmount: new Prisma.Decimal('399.90'),
    });

    const result = await service.createPublicOrder({
      customerName: '  Juan Pérez  ',
      customerPhone: ' 999888777 ',
      deliveryType: DeliveryType.STORE_PICKUP,
      deliveryZone: 'Should be ignored',
      paymentMethod: PaymentMethod.CASH,
      items: [{ variantId: variantA.id, quantity: 1 }],
    });

    expect(repository.createPendingOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        deliveryZone: null,
        shippingCost: new Prisma.Decimal('0'),
        totalAmount: new Prisma.Decimal('399.90'),
      }),
    );
    expect('confirmedById' in result).toBe(false);
    expect('cashRegisterId' in result).toBe(false);
    expect('customerPhone' in result).toBe(false);
  });

  it('calculates totalAmount server-side using priceOverride and configured DELIVERY shippingCost', async () => {
    repository.findActiveVariantsForCheckout.mockResolvedValue([
      variantA,
      variantB,
    ]);
    repository.createPendingOrder.mockResolvedValue(sampleOrder);

    await service.createPublicOrder({
      customerName: 'Juan Pérez',
      customerPhone: '999888777',
      deliveryType: DeliveryType.DELIVERY,
      deliveryZone: 'Miraflores, Lima',
      paymentMethod: PaymentMethod.YAPE,
      items: [
        { variantId: variantA.id, quantity: 1 },
        { variantId: variantB.id, quantity: 1 },
      ],
    });

    expect(repository.createPendingOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        shippingCost: new Prisma.Decimal('12.50'),
        totalAmount: new Prisma.Decimal('832.40'),
        items: [
          {
            variantId: variantA.id,
            quantity: 1,
            unitPrice: new Prisma.Decimal('399.90'),
          },
          {
            variantId: variantB.id,
            quantity: 1,
            unitPrice: new Prisma.Decimal('420.00'),
          },
        ],
      }),
    );
  });

  it('throws ConflictException when requested quantity exceeds stock on checkout', async () => {
    repository.findActiveVariantsForCheckout.mockResolvedValue([variantA]);

    await expect(
      service.createPublicOrder({
        customerName: 'Juan',
        customerPhone: '999888777',
        deliveryType: DeliveryType.STORE_PICKUP,
        paymentMethod: PaymentMethod.YAPE,
        items: [{ variantId: variantA.id, quantity: 99 }],
      }),
    ).rejects.toThrow(ConflictException);
    expect(repository.createPendingOrder).not.toHaveBeenCalled();
  });

  it('tracks order publicly using normalized orderCode and phone', async () => {
    repository.findByCodeAndPhone.mockResolvedValue(sampleOrder);

    const result = await service.trackOrder(' sc-a3f91c2b ', ' 999888777 ');

    expect(repository.findByCodeAndPhone).toHaveBeenCalledWith(
      'SC-A3F91C2B',
      '999888777',
    );
    expect(result.orderCode).toBe('SC-A3F91C2B');
    expect('confirmedById' in result).toBe(false);
  });

  it('throws NotFoundException when tracking order does not match phone', async () => {
    repository.findByCodeAndPhone.mockResolvedValue(null);

    await expect(
      service.trackOrder('SC-A3F91C2B', '000000000'),
    ).rejects.toThrow(NotFoundException);
  });
});
