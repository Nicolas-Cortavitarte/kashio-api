import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { MovementType } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { InventoryRepository } from './inventory.repository';

describe('InventoryRepository.applyManualMovement', () => {
  const adminUserId = '11111111-1111-4111-8111-111111111111';
  const variantId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

  let tx: {
    $queryRaw: jest.Mock;
    productVariant: { update: jest.Mock };
    inventoryMovement: { create: jest.Mock };
  };
  let prisma: { $transaction: jest.Mock };
  let repository: InventoryRepository;

  beforeEach(() => {
    tx = {
      $queryRaw: jest.fn(),
      productVariant: { update: jest.fn().mockResolvedValue({}) },
      inventoryMovement: {
        create: jest.fn(({ data }) =>
          Promise.resolve({
            id: '99999999-9999-4999-8999-999999999999',
            orderId: null,
            createdAt: new Date('2026-12-25T16:00:00.000Z'),
            ...data,
          }),
        ),
      },
    };

    prisma = {
      $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx)),
    };

    repository = new InventoryRepository(prisma as unknown as PrismaService);
  });

  it('throws NotFoundException when locked variant does not exist or is soft-deleted', async () => {
    tx.$queryRaw.mockResolvedValue([]);

    await expect(
      repository.applyManualMovement({
        variantId,
        userId: adminUserId,
        type: MovementType.IN,
        quantity: 5,
        reason: 'Restock',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(tx.productVariant.update).not.toHaveBeenCalled();
    expect(tx.inventoryMovement.create).not.toHaveBeenCalled();
  });

  it('increments stock and logs IN movement atomically', async () => {
    tx.$queryRaw.mockResolvedValue([{ id: variantId, stock: 4 }]);

    const result = await repository.applyManualMovement({
      variantId,
      userId: adminUserId,
      type: MovementType.IN,
      quantity: 6,
      reason: 'Restock',
    });

    expect(tx.productVariant.update).toHaveBeenCalledWith({
      where: { id: variantId },
      data: { stock: 10 },
    });
    expect(result).toMatchObject({
      type: MovementType.IN,
      quantity: 6,
      stockBefore: 4,
      stockAfter: 10,
    });
  });

  it('throws ConflictException when OUT exceeds available stock', async () => {
    tx.$queryRaw.mockResolvedValue([{ id: variantId, stock: 3 }]);

    await expect(
      repository.applyManualMovement({
        variantId,
        userId: adminUserId,
        type: MovementType.OUT,
        quantity: 5,
        reason: 'Shrinkage',
      }),
    ).rejects.toThrow(ConflictException);

    expect(tx.productVariant.update).not.toHaveBeenCalled();
    expect(tx.inventoryMovement.create).not.toHaveBeenCalled();
  });

  it('records absolute delta (> 0) for ADJUSTMENT to satisfy CHECK constraint', async () => {
    tx.$queryRaw.mockResolvedValue([{ id: variantId, stock: 10 }]);

    const result = await repository.applyManualMovement({
      variantId,
      userId: adminUserId,
      type: MovementType.ADJUSTMENT,
      quantity: 7,
      reason: 'Physical count mismatch',
    });

    expect(tx.productVariant.update).toHaveBeenCalledWith({
      where: { id: variantId },
      data: { stock: 7 },
    });
    expect(result).toMatchObject({
      type: MovementType.ADJUSTMENT,
      quantity: 3,
      stockBefore: 10,
      stockAfter: 7,
    });
  });

  it('throws BadRequestException when ADJUSTMENT matches current stock', async () => {
    tx.$queryRaw.mockResolvedValue([{ id: variantId, stock: 7 }]);

    await expect(
      repository.applyManualMovement({
        variantId,
        userId: adminUserId,
        type: MovementType.ADJUSTMENT,
        quantity: 7,
        reason: 'No change',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(tx.productVariant.update).not.toHaveBeenCalled();
    expect(tx.inventoryMovement.create).not.toHaveBeenCalled();
  });
});
