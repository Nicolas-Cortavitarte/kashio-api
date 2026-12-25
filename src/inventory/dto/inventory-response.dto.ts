import { ApiProperty } from '@nestjs/swagger';
import { MovementType, type InventoryMovement } from '@prisma/client';
import { PaginationMetaDto } from '../../common/dto/pagination-meta.dto';

export type InventoryMovementEntity = Pick<
  InventoryMovement,
  | 'id'
  | 'variantId'
  | 'orderId'
  | 'userId'
  | 'type'
  | 'quantity'
  | 'stockBefore'
  | 'stockAfter'
  | 'reason'
  | 'createdAt'
>;

export interface LowStockVariantEntity {
  id: string;
  productId: string;
  sku: string;
  size: string;
  color: string;
  stock: number;
  minStock: number;
  product: {
    name: string;
    slug: string;
    isActive: boolean;
  };
}

export class InventoryMovementResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440040' })
  id: string;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440020' })
  variantId: string;

  @ApiProperty({ example: null, nullable: true })
  orderId: string | null;

  @ApiProperty({ example: '11111111-1111-4111-8111-111111111111' })
  userId: string;

  @ApiProperty({ enum: MovementType, example: MovementType.IN })
  type: MovementType;

  @ApiProperty({ example: 10 })
  quantity: number;

  @ApiProperty({ example: 5 })
  stockBefore: number;

  @ApiProperty({ example: 15 })
  stockAfter: number;

  @ApiProperty({ example: 'Supplier restock batch #2026-12' })
  reason: string;

  @ApiProperty({ example: '2026-12-25T16:00:00.000Z' })
  createdAt: Date;

  static fromEntity(
    movement: InventoryMovementEntity,
  ): InventoryMovementResponseDto {
    const dto = new InventoryMovementResponseDto();
    dto.id = movement.id;
    dto.variantId = movement.variantId;
    dto.orderId = movement.orderId;
    dto.userId = movement.userId;
    dto.type = movement.type;
    dto.quantity = movement.quantity;
    dto.stockBefore = movement.stockBefore;
    dto.stockAfter = movement.stockAfter;
    dto.reason = movement.reason;
    dto.createdAt = movement.createdAt;
    return dto;
  }
}

export class LowStockVariantResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440020' })
  id: string;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  productId: string;

  @ApiProperty({ example: 'Nike Air Force 1 Low' })
  productName: string;

  @ApiProperty({ example: 'nike-air-force-1-low' })
  productSlug: string;

  @ApiProperty({ example: 'NK-AF1-42-WHT' })
  sku: string;

  @ApiProperty({ example: '42' })
  size: string;

  @ApiProperty({ example: 'White' })
  color: string;

  @ApiProperty({ example: 1 })
  stock: number;

  @ApiProperty({ example: 2 })
  minStock: number;

  static fromEntity(
    variant: LowStockVariantEntity,
  ): LowStockVariantResponseDto {
    const dto = new LowStockVariantResponseDto();
    dto.id = variant.id;
    dto.productId = variant.productId;
    dto.productName = variant.product.name;
    dto.productSlug = variant.product.slug;
    dto.sku = variant.sku;
    dto.size = variant.size;
    dto.color = variant.color;
    dto.stock = variant.stock;
    dto.minStock = variant.minStock;
    return dto;
  }
}

export class PaginatedInventoryMovementsResponseDto {
  @ApiProperty({ type: InventoryMovementResponseDto, isArray: true })
  data: InventoryMovementResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}

export class PaginatedLowStockVariantsResponseDto {
  @ApiProperty({ type: LowStockVariantResponseDto, isArray: true })
  data: LowStockVariantResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}
