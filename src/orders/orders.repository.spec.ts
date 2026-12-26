import { ConflictException } from '@nestjs/common';
import {
  DeliveryType,
  MovementType,
  OrderStatus,
  PaymentMethod,
  Prisma,
} from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { OrderRepository } from './orders.repository';

describe('OrderRepository', () => {
  const orderId = '550e8400-e29b-41d4-a716-446655440070';
  const userId = '11111111-1111-4111-8111-111111111111';
  const registerId = '550e8400-e29b-41d4-a716-446655440050';
  const variantId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  const baseOrderResult = {
    id: orderId,
    orderCode: 'SC-A3F91C2B',
    customerName: 'Juan Pérez',
    customerPhone: '999888777',
    deliveryType: DeliveryType.STORE_PICKUP,
    deliveryZone: null,
    shippingCost: new Prisma.Decimal('0.00'),
    paymentMethod: PaymentMethod.YAPE,
    status: OrderStatus.CONFIRMED,
    totalAmount: new Prisma.Decimal('399.90'),
    confirmedById: userId,
    cashRegisterId: registerId,
    createdAt: new Date('2026-12-26T17:00:00.000Z'),
    updatedAt: new Date('2026-12-26T17:00:00.000Z'),
    items: [],
  };

  let tx: {
    $queryRaw: jest.Mock;
    cashRegister: { findFirst: jest.Mock };
    orderItem: { findMany: jest.Mock };
    productVariant: { update: jest.Mock };
    inventoryMovement: { create: jest.Mock };
    order: { update: jest.Mock };
  };
  let prisma: { $transaction: jest.Mock };
  let repository: OrderRepository;

  beforeEach(() => {
    tx = {
      $queryRaw: jest.fn(),
      cashRegister: { findFirst: jest.fn() },
      orderItem: { findMany: jest.fn() },
      productVariant: { update: jest.fn().mockResolvedValue({}) },
      inventoryMovement: { create: jest.fn().mockResolvedValue({}) },
      order: { update: jest.fn().mockResolvedValue(baseOrderResult) },
    };

    prisma = {
      $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx)),
    };

    repository = new OrderRepository(prisma as unknown as PrismaService);
  });

  it('rejects confirming an order when no cash register is open', async () => {
    tx.$queryRaw.mockResolvedValueOnce([
      { id: orderId, order_code: 'SC-A3F91C2B', status: OrderStatus.PENDING },
    ]);
    tx.cashRegister.findFirst.mockResolvedValueOnce(null);

    await expect(repository.confirmOrder(orderId, userId)).rejects.toThrow(
      ConflictException,
    );
    expect(tx.productVariant.update).not.toHaveBeenCalled();
  });

  it('deducts stock, logs OUT movement, and links open register on confirm', async () => {
    tx.$queryRaw
      .mockResolvedValueOnce([
        { id: orderId, order_code: 'SC-A3F91C2B', status: OrderStatus.PENDING },
      ])
      .mockResolvedValueOnce([{ id: variantId, sku: 'NK-AF1-42-WHT', stock: 5 }]);
    tx.cashRegister.findFirst.mockResolvedValueOnce({ id: registerId });
    tx.orderItem.findMany.mockResolvedValueOnce([{ variantId, quantity: 2 }]);

    await repository.confirmOrder(orderId, userId);

    expect(tx.productVariant.update).toHaveBeenCalledWith({
      where: { id: variantId },
      data: { stock: 3 },
    });
    expect(tx.inventoryMovement.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        variantId,
        orderId,
        userId,
        type: MovementType.OUT,
        quantity: 2,
        stockBefore: 5,
        stockAfter: 3,
      }),
    });
    expect(tx.order.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: orderId },
        data: {
          status: OrderStatus.CONFIRMED,
          confirmedById: userId,
          cashRegisterId: registerId,
        },
      }),
    );
  });

  it('restores stock and logs IN movement when cancelling a CONFIRMED order', async () => {
    tx.$queryRaw
      .mockResolvedValueOnce([
        { id: orderId, order_code: 'SC-A3F91C2B', status: OrderStatus.CONFIRMED },
      ])
      .mockResolvedValueOnce([{ id: variantId, stock: 3 }]);
    tx.orderItem.findMany.mockResolvedValueOnce([{ variantId, quantity: 2 }]);

    await repository.cancelOrder(orderId, userId);

    expect(tx.productVariant.update).toHaveBeenCalledWith({
      where: { id: variantId },
      data: { stock: 5 },
    });
    expect(tx.inventoryMovement.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        variantId,
        orderId,
        userId,
        type: MovementType.IN,
        quantity: 2,
        stockBefore: 3,
        stockAfter: 5,
      }),
    });
  });

  it('cancels a PENDING order without touching stock or inventory movements', async () => {
    tx.$queryRaw.mockResolvedValueOnce([
      { id: orderId, order_code: 'SC-A3F91C2B', status: OrderStatus.PENDING },
    ]);

    await repository.cancelOrder(orderId, userId);

    expect(tx.productVariant.update).not.toHaveBeenCalled();
    expect(tx.inventoryMovement.create).not.toHaveBeenCalled();
  });

  it('rejects cancelling a DELIVERED order', async () => {
    tx.$queryRaw.mockResolvedValueOnce([
      { id: orderId, order_code: 'SC-A3F91C2B', status: OrderStatus.DELIVERED },
    ]);

    await expect(repository.cancelOrder(orderId, userId)).rejects.toThrow(
      ConflictException,
    );
  });
});
