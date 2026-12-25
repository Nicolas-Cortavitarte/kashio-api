import { BadRequestException } from '@nestjs/common';
import { MovementType } from '@prisma/client';
import type {
  InventoryMovementEntity,
  LowStockVariantEntity,
} from './dto/inventory-response.dto';
import type { InventoryRepository } from './inventory.repository';
import { InventoryService } from './inventory.service';

describe('InventoryService', () => {
  const adminUserId = '11111111-1111-4111-8111-111111111111';
  const variantId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

  const sampleMovement: InventoryMovementEntity = {
    id: '99999999-9999-4999-8999-999999999999',
    variantId,
    orderId: null,
    userId: adminUserId,
    type: MovementType.IN,
    quantity: 10,
    stockBefore: 5,
    stockAfter: 15,
    reason: 'Supplier restock',
    createdAt: new Date('2026-12-25T16:00:00.000Z'),
  };

  const sampleLowStock: LowStockVariantEntity = {
    id: variantId,
    productId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    sku: 'NK-AF1-42-WHT',
    size: '42',
    color: 'White',
    stock: 1,
    minStock: 2,
    product: {
      name: 'Nike Air Force 1 Low',
      slug: 'nike-air-force-1-low',
      isActive: true,
    },
  };

  let repository: {
    findMovements: jest.Mock;
    findLowStockVariants: jest.Mock;
    applyManualMovement: jest.Mock;
  };
  let service: InventoryService;

  beforeEach(() => {
    repository = {
      findMovements: jest.fn(),
      findLowStockVariants: jest.fn(),
      applyManualMovement: jest.fn(),
    };

    service = new InventoryService(
      repository as unknown as InventoryRepository,
    );
  });

  it('returns paginated inventory movements', async () => {
    repository.findMovements.mockResolvedValue({
      items: [sampleMovement],
      total: 21,
    });

    const result = await service.findMovements({ page: 1, limit: 20 });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].stockAfter).toBe(15);
    expect(result.meta).toEqual({
      total: 21,
      page: 1,
      limit: 20,
      totalPages: 2,
    });
  });

  it('returns paginated low-stock variants flattened with product name and slug', async () => {
    repository.findLowStockVariants.mockResolvedValue({
      items: [sampleLowStock],
      total: 1,
    });

    const result = await service.findLowStockVariants({ page: 1, limit: 20 });

    expect(result.data[0]).toEqual({
      id: sampleLowStock.id,
      productId: sampleLowStock.productId,
      productName: 'Nike Air Force 1 Low',
      productSlug: 'nike-air-force-1-low',
      sku: 'NK-AF1-42-WHT',
      size: '42',
      color: 'White',
      stock: 1,
      minStock: 2,
    });
  });

  it('rejects quantity < 1 for IN and OUT movements', async () => {
    await expect(
      service.createMovement(
        { variantId, type: MovementType.IN, quantity: 0, reason: 'Bad input' },
        adminUserId,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createMovement(
        { variantId, type: MovementType.OUT, quantity: 0, reason: 'Bad input' },
        adminUserId,
      ),
    ).rejects.toThrow(BadRequestException);

    expect(repository.applyManualMovement).not.toHaveBeenCalled();
  });

  it('allows quantity 0 for ADJUSTMENT (setting physical stock to zero)', async () => {
    repository.applyManualMovement.mockResolvedValue({
      ...sampleMovement,
      type: MovementType.ADJUSTMENT,
      quantity: 5,
      stockBefore: 5,
      stockAfter: 0,
    });

    const result = await service.createMovement(
      {
        variantId,
        type: MovementType.ADJUSTMENT,
        quantity: 0,
        reason: '  Damaged units write-off  ',
      },
      adminUserId,
    );

    expect(repository.applyManualMovement).toHaveBeenCalledWith({
      variantId,
      userId: adminUserId,
      type: MovementType.ADJUSTMENT,
      quantity: 0,
      reason: 'Damaged units write-off',
    });
    expect(result.stockAfter).toBe(0);
    expect(result.quantity).toBe(5);
  });
});
