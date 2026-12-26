import { ConflictException, NotFoundException } from '@nestjs/common';
import { CashRegisterStatus, PaymentMethod, Prisma } from '@prisma/client';
import type { CashRegisterRepository } from './cash-registers.repository';
import { CashRegisterService } from './cash-registers.service';
import type {
  CashRegisterEntity,
  PaymentMethodTotal,
} from './dto/cash-register-response.dto';

describe('CashRegisterService', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const registerId = '550e8400-e29b-41d4-a716-446655440050';

  const openRegister: CashRegisterEntity = {
    id: registerId,
    openedById: userId,
    closedById: null,
    openedAt: new Date('2026-12-26T14:00:00.000Z'),
    closedAt: null,
    openingAmount: new Prisma.Decimal('150.00'),
    actualCash: null,
    status: CashRegisterStatus.OPEN,
    notes: 'Morning float',
  };

  const sampleTotals: PaymentMethodTotal[] = [
    {
      paymentMethod: PaymentMethod.CASH,
      amount: new Prisma.Decimal('350.00'),
      count: 3,
    },
    {
      paymentMethod: PaymentMethod.YAPE,
      amount: new Prisma.Decimal('520.50'),
      count: 4,
    },
    {
      paymentMethod: PaymentMethod.PLIN,
      amount: new Prisma.Decimal('180.00'),
      count: 1,
    },
  ];

  let repository: {
    findMany: jest.Mock;
    findById: jest.Mock;
    findOpen: jest.Mock;
    getSalesTotalsByPaymentMethod: jest.Mock;
    createOpen: jest.Mock;
    closeRegister: jest.Mock;
  };
  let service: CashRegisterService;

  beforeEach(() => {
    repository = {
      findMany: jest.fn(),
      findById: jest.fn(),
      findOpen: jest.fn(),
      getSalesTotalsByPaymentMethod: jest.fn(),
      createOpen: jest.fn(),
      closeRegister: jest.fn(),
    };

    service = new CashRegisterService(
      repository as unknown as CashRegisterRepository,
    );
  });

  it('throws NotFoundException when there is no open cash register', async () => {
    repository.findOpen.mockResolvedValue(null);

    await expect(service.findCurrent()).rejects.toThrow(NotFoundException);
  });

  it('computes expectedCash from openingAmount + CASH sales only (excluding Yape/Plin)', async () => {
    repository.findOpen.mockResolvedValue(openRegister);
    repository.getSalesTotalsByPaymentMethod.mockResolvedValue(sampleTotals);

    const result = await service.findCurrent();

    expect(result.summary).toEqual({
      cashSales: 350,
      yapeSales: 520.5,
      plinSales: 180,
      bankTransferSales: 0,
      posSales: 0,
      totalSales: 1050.5,
      ordersCount: 8,
      expectedCash: 500,
      difference: null,
    });
  });

  it('computes difference on close (actualCash - expectedCash)', async () => {
    repository.closeRegister.mockResolvedValue({
      ...openRegister,
      status: CashRegisterStatus.CLOSED,
      closedById: userId,
      closedAt: new Date('2026-12-26T22:00:00.000Z'),
      actualCash: new Prisma.Decimal('495.00'),
    });
    repository.getSalesTotalsByPaymentMethod.mockResolvedValue(sampleTotals);

    const result = await service.close(
      registerId,
      { actualCash: 495, notes: '  Short by 5 soles  ' },
      userId,
    );

    expect(repository.closeRegister).toHaveBeenCalledWith({
      id: registerId,
      closedById: userId,
      actualCash: 495,
      closingNotes: 'Short by 5 soles',
    });
    expect(result.summary.expectedCash).toBe(500);
    expect(result.summary.difference).toBe(-5);
  });

  it('throws ConflictException when opening a register while one is already open', async () => {
    repository.findOpen.mockResolvedValue(openRegister);

    await expect(service.open({ openingAmount: 100 }, userId)).rejects.toThrow(
      ConflictException,
    );
    expect(repository.createOpen).not.toHaveBeenCalled();
  });

  it('translates P2002 race condition into ConflictException on open', async () => {
    repository.findOpen.mockResolvedValue(null);
    repository.createOpen.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '6.19.3',
      }),
    );

    await expect(service.open({ openingAmount: 100 }, userId)).rejects.toThrow(
      ConflictException,
    );
  });

  it('returns paginated cash register history', async () => {
    repository.findMany.mockResolvedValue({
      items: [openRegister],
      total: 25,
    });

    const result = await service.findMany({ page: 1, limit: 20 });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].openingAmount).toBe(150);
    expect(result.meta).toEqual({
      total: 25,
      page: 1,
      limit: 20,
      totalPages: 2,
    });
  });
});
