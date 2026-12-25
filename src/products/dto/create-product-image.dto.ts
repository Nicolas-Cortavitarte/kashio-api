import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsInt, IsOptional, IsUrl, MaxLength, Min } from "class-validator";

export class CreateProductImageDto {
    @ApiProperty({ example: 'https://cdn.example.com/products/air-force-1.webp', maxLength: 500 })
    @IsUrl({ protocols: ['https'], require_protocol: true })
    @MaxLength(500)
    url: string;

    @ApiPropertyOptional({ example: false, default: false })
    @IsOptional()
    @IsBoolean()
    isPrimary?: boolean;

    @ApiPropertyOptional({ example: 0, minimum: 0, default: 0 })
    @IsOptional()
    @IsInt()
    @Min(0)
    sortOrder?: number
}