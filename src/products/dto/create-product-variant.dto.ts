import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
    IsInt,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
    Min,
} from "class-validator";

export class CreateProductVariantDto {
    @ApiProperty({ example: 'NK-AF1-42-WHT', maxLength: 60 })
    @IsString()
    @IsNotEmpty()
    @MaxLength(60)
    sku: string;

    @ApiProperty({ example: '42', maxLength: 20 })
    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    size: string;

    @ApiProperty({ example: 'White', maxLength: 40 })
    @IsString()
    @IsNotEmpty()
    @MaxLength(40)
    color: string;

    @ApiPropertyOptional({ example: 10, minimum: 0, default: 0 })
    @IsOptional()
    @IsInt()
    @Min(0)
    initialStock?: number;

    @ApiPropertyOptional({ example: 2, minimum: 0, default: 2 })
    @IsOptional()
    @IsInt()
    @Min(0)
    minStock?: number;

    @ApiPropertyOptional({ example: 429.9, minimum: 0.01, nullable: true })
    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0.01)
    priceOverride?: number | null;
}
