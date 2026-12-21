import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsString, IsUUID, Matches, MaxLength, Min } from "class-validator";

export class CreateProductDto {
    @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
    @IsUUID()
    categoryId: string;

    @ApiProperty({ example: 'Nike Air Force 1 Low', maxLength: 150 })
    @IsString()
    @IsNotEmpty()
    @MaxLength(150)
    name: string;

    @ApiPropertyOptional({ example: 'nike-air-force-1-low', maxLength: 180 })
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(180)
    @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: 'slug must be lowercase alphanumeric with hyphens' })
    slug?: string;

    @ApiPropertyOptional({ example: 'Classic low-top leather sneakers', maxLength: 2000 })
    @IsOptional()
    @IsString()
    @MaxLength(2000)
    description?: string;

    @ApiProperty({ example: 399.9, minimum: 0.01 })
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0.01)
    basePrice: number;

    @ApiProperty({ example: 220.0, minimum: 0 })
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    costPrice: number;

    @ApiPropertyOptional({ example: true, default: true })
    @IsOptional()
    @IsBoolean()
    isActive?: boolean;
}