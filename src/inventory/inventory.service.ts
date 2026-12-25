import { BadRequestException, Injectable } from '@nestjs/common';
import { MovementType } from '@prisma/client';
import { buildPaginationMeta } from '../common/dto/pagination-meta.dto';
import type { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import type { CreateInventoryMovementDto } from './dto/create-inventory-movement.dto';
import type { InventoryMovementsQueryDto } from './dto/inventory-query.dto';
import {
  InventoryMovementResponseDto,
  LowStockVariantResponseDto,
  type PaginatedInventoryMovementsResponseDto,
  type PaginatedLowStockVariantsResponseDto,
} from './dto/inventory-response.dto';
import { InventoryRepository } from './inventory.repository';

@Injectable()
export class InventoryService {
  constructor(private readonly inventoryRepository: InventoryRepository) {}

  async findMovements(
    query: InventoryMovementsQueryDto,
  ): Promise<PaginatedInventoryMovementsResponseDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const { items, total } = await this.inventoryRepository.findMovements(query);

    return {
      data: items.map((item) => InventoryMovementResponseDto.fromEntity(item)),
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async findLowStockVariants(
    query: PaginationQueryDto,
  ): Promise<PaginatedLowStockVariantsResponseDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const { items, total } =
      await this.inventoryRepository.findLowStockVariants(query);

    return {
      data: items.map((item) => LowStockVariantResponseDto.fromEntity(item)),
      meta: buildPaginationMeta(total, page, limit),
    };
  }

  async createMovement(
    dto: CreateInventoryMovementDto,
    userId: string,
  ): Promise<InventoryMovementResponseDto> {
    if (
      (dto.type === MovementType.IN || dto.type === MovementType.OUT) &&
      dto.quantity < 1
    ) {
      throw new BadRequestException(
        `Quantity must be at least 1 for ${dto.type} movements`,
      );
    }

    const movement = await this.inventoryRepository.applyManualMovement({
      variantId: dto.variantId,
      userId,
      type: dto.type,
      quantity: dto.quantity,
      reason: dto.reason.trim(),
    });

    return InventoryMovementResponseDto.fromEntity(movement);
  }
}
