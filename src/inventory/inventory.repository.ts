import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MovementType, type Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import type { InventoryMovementsQueryDto } from './dto/inventory-query.dto';
import type {
  InventoryMovementEntity,
  LowStockVariantEntity,
} from './dto/inventory-response.dto';

const MOVEMENT_SELECT = {
  id: true,
  variantId: true,
  orderId: true,
  userId: true,
  type: true,
  quantity: true,
  stockBefore: true,
  stockAfter: true,
  reason: true,
  createdAt: true,
} as const;

const LOW_STOCK_SELECT = {
  id: true,
  productId: true,
  sku: true,
  size: true,
  color: true,
  stock: true,
  minStock: true,
  product: {
    select: {
      name: true,
      slug: true,
      isActive: true,
    },
  },
} as const;

@Injectable()
export class InventoryRepository {
  constructor(private readonly prisma: PrismaService) { }

  async findMovements(
    query: InventoryMovementsQueryDto,
  ): Promise<{ items: InventoryMovementEntity[]; total: number }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.InventoryMovementWhereInput = {
      ...(query.variantId ? { variantId: query.variantId } : {}),
      ...(query.orderId ? { orderId: query.orderId } : {}),
      ...(query.type ? { type: query.type } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.inventoryMovement.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take: limit,
        select: MOVEMENT_SELECT,
      }),
      this.prisma.inventoryMovement.count({ where }),
    ]);

    return { items, total };
  }

  async findLowStockVariants(
    query: PaginationQueryDto,
  ): Promise<{ items: LowStockVariantEntity[]; total: number }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductVariantWhereInput = {
      deletedAt: null,
      product: { deletedAt: null },
      stock: { lte: this.prisma.productVariant.fields.minStock },
    };

    const [items, total] = await Promise.all([
      this.prisma.productVariant.findMany({
        where,
        orderBy: [{ stock: 'asc' }, { id: 'asc' }],
        skip,
        take: limit,
        select: LOW_STOCK_SELECT,
      }),
      this.prisma.productVariant.count({ where }),
    ]);

    return { items, total };
  }

  applyManualMovement(params: {
    variantId: string;
    userId: string;
    type: MovementType;
    quantity: number;
    reason: string;
  }): Promise<InventoryMovementEntity> {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string; stock: number }>>`
        SELECT v."id", v."stock"
        FROM "product_variants" v
        INNER JOIN "products" p ON p."id" = v."product_id"
        WHERE v."id" = ${params.variantId}::uuid
          AND v."deleted_at" IS NULL
          AND p."deleted_at" IS NULL
        FOR UPDATE OF v
      `;

      const locked = rows[0];
      if (!locked) {
        throw new NotFoundException('Product variant not found');
      }

      const stockBefore = locked.stock;
      let stockAfter: number;
      let movementQuantity: number;

      if (params.type === MovementType.IN) {
        stockAfter = stockBefore + params.quantity;
        movementQuantity = params.quantity;
      } else if (params.type === MovementType.OUT) {
        stockAfter = stockBefore - params.quantity;
        if (stockAfter < 0) {
          throw new ConflictException(
            `Insufficient stock (available: ${stockBefore}, requested: ${params.quantity})`,
          );
        }
        movementQuantity = params.quantity;
      } else {
        stockAfter = params.quantity;
        const delta = Math.abs(stockAfter - stockBefore);
        if (delta === 0) {
          throw new BadRequestException(
            'Adjustment target stock must differ from current stock',
          );
        }
        movementQuantity = delta;
      }

      await tx.productVariant.update({
        where: { id: params.variantId },
        data: { stock: stockAfter },
      });

      return tx.inventoryMovement.create({
        data: {
          variantId: params.variantId,
          userId: params.userId,
          type: params.type,
          quantity: movementQuantity,
          stockBefore,
          stockAfter,
          reason: params.reason,
        },
        select: MOVEMENT_SELECT,
      });
    });
  }
}
