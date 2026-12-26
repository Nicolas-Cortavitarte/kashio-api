import { ConflictException, NotFoundException } from '@nestjs/common';
import { CashRegisterStatus, OrderStatus, PaymentMethod, Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { CashRegisterRepository } from './cash-registers.repository';

describe('CashRegisterRepository', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const registerId = '550e8400-e29b-41d4-a716-446655440050';

  let tx: {
    $queryRaw: jest.Mock;
    cashRegister: { update: jest.Mock };
  };
  let prisma: {
    $transaction: jest.Mock;
    order: { groupBy: jest.Mock };
  };
  let repository: CashRegisterRepository;

  beforeEach(() => {
    tx = {
      $queryRaw: jest.fn(),
      cashRegister: {
        update: jest.fn(({ data }) =>
          Promise.resolve({
            id: registerId,
            openedById: userId,
            openedAt: new Date('2026-12-26T14:00:00.000Z'),
            openingAmount: new Prisma.Decimal('150.00'),
            ...data,
          }),
        ),
      },
    };

    prisma = {
      $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx)),
      order: { groupBy: jest.fn() },
    };

    repository = new CashRegisterRepository(prisma as unknown as PrismaService);
  });

  it('throws NotFoundException when closing a missing cash register', async () => {
    tx.$queryRaw.mockResolvedValue([]);

    await expect(
      repository.closeRegister({
        id: registerId,
        closedById: userId,
        actualCash: 500,
      }),
    ).rejects.toThrow(NotFoundException);
    expect(tx.cashRegister.update).not.toHaveBeenCalled();
  });

  it('throws ConflictException when closing an already closed register', async () => {
    tx.$queryRaw.mockResolvedValue([
      { id: registerId, status: CashRegisterStatus.CLOSED, notes: null },
    ]);

    await expect(
      repository.closeRegister({
        id: registerId,
        closedById: userId,
        actualCash: 500,
      }),
    ).rejects.toThrow(ConflictException);
    expect(tx.cashRegister.update).not.toHaveBeenCalled();
  });

  it('merges opening and closing notes when closing an open register', async () => {
    tx.$queryRaw.mockResolvedValue([
      {
        id: registerId,
        status: CashRegisterStatus.OPEN,
        notes: 'Morning float',
      },
    ]);

    const result = await repository.closeRegister({
      id: registerId,
      closedById: userId,
      actualCash: 500,
      closingNotes: 'Handed over',
    });

    expect(tx.cashRegister.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: registerId },
        data: expect.objectContaining({
          status: CashRegisterStatus.CLOSED,
          closedById: userId,
          actualCash: 500,
          notes: 'Morning float\n[CLOSE] Handed over',
        }),
      }),
    );
    expect(result.status).toBe(CashRegisterStatus.CLOSED);
  });

  it('groups CONFIRMED and DELIVERED orders by paymentMethod', async () => {
    prisma.order.groupBy.mockResolvedValue([
      {
        paymentMethod: PaymentMethod.CASH,
        _sum: { totalAmount: new Prisma.Decimal('300.00') },
        _count: { _all: 2 },
      },
    ]);

    const totals = await repository.getSalesTotalsByPaymentMethod(registerId);

    expect(prisma.order.groupBy).toHaveBeenCalledWith({
      by: ['paymentMethod'],
      where: {
        cashRegisterId: registerId,
        status: { in: [OrderStatus.CONFIRMED, OrderStatus.DELIVERED] },
      },
      _sum: { totalAmount: true },
      _count: { _all: true },
    });
    expect(totals).toEqual([
      {
        paymentMethod: PaymentMethod.CASH,
        amount: new Prisma.Decimal('300.00'),
        count: 2,
      },
    ]);
  });
});
