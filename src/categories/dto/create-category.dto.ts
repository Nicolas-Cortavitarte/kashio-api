import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from "class-validator";

export class CreateCategoryDto {
    @ApiProperty({ example: 'ropa deportiva', maxLength: 80 })
    @IsString()
    @IsNotEmpty()
    @MaxLength(80)
    name: string;

    @ApiPropertyOptional({ example: 'ropa-deportiva', maxLength: 100 })
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: 'slug must be lowercase alphanumeric with hyphens' })
    slug?: string;
}