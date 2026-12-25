import { ApiPropertyOptional } from '@nestjs/swagger';
import { MovementType } from '@prisma/client';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class InventoryMovementsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: '550e8400-e29b-41d4-a716-446655440020' })
  @IsOptional()
  @IsUUID()
  variantId?: string;

  @ApiPropertyOptional({ example: '550e8400-e29b-41d4-a716-446655440030' })
  @IsOptional()
  @IsUUID()
  orderId?: string;

  @ApiPropertyOptional({ enum: MovementType, example: MovementType.IN })
  @IsOptional()
  @IsEnum(MovementType)
  type?: MovementType;
}
