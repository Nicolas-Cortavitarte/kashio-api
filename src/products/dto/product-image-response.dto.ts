import { ApiProperty } from "@nestjs/swagger";
import type { ProductImage } from "@prisma/client";

export type ProductImageEntity = Pick<
    ProductImage,
    'id' | 'productId' | 'url' | 'isPrimary' | 'sortOrder' | 'createdAt'
>;

export class ProductImageResponseDto {
    @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440010' })
    id: string;

    @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
    productId: string;

    @ApiProperty({ example: 'https://cdn.example.com/products/air-force-1.webp' })
    url: string;

    @ApiProperty({ example: true })
    isPrimary: boolean;

    @ApiProperty({ example: 0 })
    sortOrder: number;

    @ApiProperty({ example: '2026-12-25T15:00:00.000Z' })
    createdAt: Date;

    static fromEntity(productImage: ProductImageEntity): ProductImageResponseDto {
        const dto = new ProductImageResponseDto();
        dto.id = productImage.id;
        dto.productId = productImage.productId;
        dto.url = productImage.url;
        dto.isPrimary = productImage.isPrimary;
        dto.sortOrder = productImage.sortOrder;
        dto.createdAt = productImage.createdAt;
        return dto;
    }
}
