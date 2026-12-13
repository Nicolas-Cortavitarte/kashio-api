import { ApiProperty } from "@nestjs/swagger";
import type { Category } from "@prisma/client";

export class CategoryResponseDto {
    @ApiProperty({ example: 'uuid' })
    id: string;

    @ApiProperty({ example: 'Nombre de la categoría' })
    name: string;

    @ApiProperty({ example: 'zapatilla-urbana' })
    slug: string;

    @ApiProperty({ example: '2026-11-10T02:00:00.000Z' })
    createdAt: Date;

    @ApiProperty({ example: '2026-12-10T02:00:00.000Z' })
    updatedAt: Date;

    static fromEntity(category: Category): CategoryResponseDto {
        const dto = new CategoryResponseDto();
        dto.id = category.id;
        dto.name = category.name;
        dto.slug = category.slug;
        dto.createdAt = category.createdAt;
        dto.updatedAt = category.updatedAt;
        return dto;
    }
}