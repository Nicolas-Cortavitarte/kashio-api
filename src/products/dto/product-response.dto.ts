import { ApiProperty } from "@nestjs/swagger";
import type { Product } from "@prisma/client";

export type PublicProductEntity = Pick<
    Product,
    'id' | 'categoryId' | 'name' | 'slug' | 'description' | 'basePrice' | 'isActive' | 'createdAt' | 'updatedAt'
>;

export type AdminProductEntity = PublicProductEntity & Pick<Product, 'costPrice'>;

export class ProductResponseDto {
    @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
    id: string;

    @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440001' })
    categoryId: string;

    @ApiProperty({ example: 'Nike Air Force 1 Low' })
    name: string;

    @ApiProperty({ example: 'nike-air-force-1-low' })
    slug: string;

    @ApiProperty({ example: 'Classic low-top leather sneakers', nullable: true })
    description: string | null;

    @ApiProperty({ example: 399.9 })
    basePrice: number;

    @ApiProperty({ example: true })
    isActive: boolean;

    @ApiProperty({ example: '2026-12-19T15:00:00.000Z' })
    createdAt: Date;

    @ApiProperty({ example: '2026-12-19T15:00:00.000Z' })
    updatedAt: Date;

    static fromEntity(product: PublicProductEntity): ProductResponseDto {
        const dto = new ProductResponseDto();
        dto.id = product.id;
        dto.categoryId = product.categoryId;
        dto.name = product.name;
        dto.slug = product.slug;
        dto.description = product.description;
        dto.basePrice = product.basePrice.toNumber();
        dto.isActive = product.isActive;
        dto.createdAt = product.createdAt;
        dto.updatedAt = product.updatedAt;
        return dto;
    }
}

export class AdminProductResponseDto extends ProductResponseDto {
    @ApiProperty({ example: 220.0 })
    costPrice: number;

    static fromEntity(product: AdminProductEntity): AdminProductResponseDto {
        const dto = new AdminProductResponseDto();
        Object.assign(dto, ProductResponseDto.fromEntity(product));
        dto.costPrice = product.costPrice.toNumber();
        return dto;
    }
}

export class PaginationMetaDto {
    @ApiProperty({ example: 42 })
    total: number;

    @ApiProperty({ example: 1 })
    page: number;

    @ApiProperty({ example: 20 })
    limit: number;

    @ApiProperty({ example: 3 })
    totalPages: number;
}

export class PaginatedProductsResponseDto {
    @ApiProperty({ type: ProductResponseDto, isArray: true })
    data: ProductResponseDto[];

    @ApiProperty({ type: PaginationMetaDto })
    meta: PaginationMetaDto;
}

export class PaginatedAdminProductsResponseDto {
    @ApiProperty({ type: AdminProductResponseDto, isArray: true })
    data: AdminProductResponseDto[];

    @ApiProperty({ type: PaginationMetaDto })
    meta: PaginationMetaDto;
}
