import { ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsBoolean, IsOptional, IsString, IsUUID, MaxLength } from "class-validator";
import { PaginationQueryDto } from "../../common/dto/pagination-query.dto";

export class ProductQueryDto extends PaginationQueryDto {
    @ApiPropertyOptional({ example: 'air force', maxLength: 100 })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    search?: string;

    @ApiPropertyOptional({ example: '550e8400-e29b-41d4-a716-446655440000' })
    @IsOptional()
    @IsUUID()
    categoryId?: string;

    @ApiPropertyOptional({ example: 'zapatillas', maxLength: 100 })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    categorySlug?: string;
}

export class AdminProductQueryDto extends ProductQueryDto {
    @ApiPropertyOptional({ example: true })
    @IsOptional()
    @Transform(({ value }) => value === 'true' ? true : value === 'false' ? false : value)
    @IsBoolean()
    isActive?: boolean;
}