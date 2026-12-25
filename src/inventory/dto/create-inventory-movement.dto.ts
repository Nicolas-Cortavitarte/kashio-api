import { ApiProperty } from '@nestjs/swagger';
import { MovementType } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateInventoryMovementDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440020' })
  @IsUUID()
  variantId: string;

  @ApiProperty({
    enum: MovementType,
    example: MovementType.IN,
    description:
      'IN/OUT: positive delta units (>= 1). ADJUSTMENT: new physical stock count (>= 0).',
  })
  @IsEnum(MovementType)
  type: MovementType;

  @ApiProperty({
    example: 10,
    minimum: 0,
    description:
      'For IN/OUT must be >= 1. For ADJUSTMENT represents the target counted stock (>= 0).',
  })
  @IsInt()
  @Min(0)
  quantity: number;

  @ApiProperty({ example: 'Supplier restock batch #2026-12', maxLength: 200 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  reason: string;
}
