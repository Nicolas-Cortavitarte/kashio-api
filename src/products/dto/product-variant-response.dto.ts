import { ApiProperty } from "@nestjs/swagger";
import type { Prisma, ProductVariant } from "@prisma/client";

export type PublicProductVariantEntity = Pick<
    ProductVariant,
    'id' | 'productId' | 'sku' | 'size' | 'color' | 'stock' | 'priceOverride' | 'createdAt' | 'updatedAt'
>;

export type AdminProductVariantEntity = PublicProductVariantEntity &
    Pick<ProductVariant, 'minStock'>;

export class ProductVariantResponseDto {
    @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440020' })
    id: string;

    @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
    productId: string;

    @ApiProperty({ example: 'NK-AF1-42-WHT' })
    sku: string;

    @ApiProperty({ example: '42' })
    size: string;

    @ApiProperty({ example: 'White' })
    color: string;

    @ApiProperty({ example: 10 })
    stock: number;

    @ApiProperty({ example: 429.9, nullable: true })
    priceOverride: number | null;

    @ApiProperty({ example: 429.9 })
    effectivePrice: number;

    @ApiProperty({ example: '2026-12-25T15:00:00.000Z' })
    createdAt: Date;

    @ApiProperty({ example: '2026-12-25T15:00:00.000Z' })
    updatedAt: Date;

    static fromEntity(
        variant: PublicProductVariantEntity,
        basePrice: Prisma.Decimal,
    ): ProductVariantResponseDto {
        const dto = new ProductVariantResponseDto();
        dto.id = variant.id;
        dto.productId = variant.productId;
        dto.sku = variant.sku;
        dto.size = variant.size;
        dto.color = variant.color;
        dto.stock = variant.stock;
        dto.priceOverride = variant.priceOverride
            ? variant.priceOverride.toNumber()
            : null;
        dto.effectivePrice = variant.priceOverride
            ? variant.priceOverride.toNumber()
            : basePrice.toNumber();
        dto.createdAt = variant.createdAt;
        dto.updatedAt = variant.updatedAt;
        return dto;
    }
}

export class AdminProductVariantResponseDto extends ProductVariantResponseDto {
    @ApiProperty({ example: 2 })
    minStock: number;

    static fromEntity(
        variant: AdminProductVariantEntity,
        basePrice: Prisma.Decimal,
    ): AdminProductVariantResponseDto {
        const dto = new AdminProductVariantResponseDto();
        Object.assign(dto, ProductVariantResponseDto.fromEntity(variant, basePrice));
        dto.minStock = variant.minStock;
        return dto;
    }
}
