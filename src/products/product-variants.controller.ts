import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
} from "@nestjs/common";
import { CurrentUser, Public } from "@nestjs/authentication";
import { Can } from "@nestjs/authorization";
import {
    ApiBearerAuth,
    ApiConflictResponse,
    ApiCreatedResponse,
    ApiForbiddenResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiTags,
    ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import type { AuthenticatedUserProfile } from "../auth/auth.types";
import { ProductPolicy } from "./policies/product.policy";
import { ProductVariantService } from "./product-variants.service";
import { CreateProductVariantDto } from "./dto/create-product-variant.dto";
import { UpdateProductVariantDto } from "./dto/update-product-variant.dto";
import {
    AdminProductVariantResponseDto,
    ProductVariantResponseDto,
} from "./dto/product-variant-response.dto";

@ApiTags('Product Variants')
@Controller('products/:productId/variants')
export class ProductVariantController {
    constructor(private readonly productVariantService: ProductVariantService) { }

    @Get()
    @Public()
    @ApiOperation({ summary: 'List active variants of an active product' })
    @ApiNotFoundResponse({ description: 'Product not found' })
    @ApiOkResponse({ type: ProductVariantResponseDto, isArray: true })
    findManyPublic(
        @Param('productId', ParseUUIDPipe) productId: string,
    ): Promise<ProductVariantResponseDto[]> {
        return this.productVariantService.findManyPublic(productId);
    }

    @Get('admin')
    @Can(ProductPolicy, 'readAdmin')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @ApiNotFoundResponse({ description: 'Product not found' })
    @ApiOperation({ summary: 'List active variants including minStock (ADMIN only)' })
    @ApiOkResponse({ type: AdminProductVariantResponseDto, isArray: true })
    findManyAdmin(
        @Param('productId', ParseUUIDPipe) productId: string,
    ): Promise<AdminProductVariantResponseDto[]> {
        return this.productVariantService.findManyAdmin(productId);
    }

    @Post()
    @Can(ProductPolicy, 'create')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @ApiNotFoundResponse({ description: 'Product not found' })
    @ApiConflictResponse({ description: 'Variant SKU or size/color combination already exists' })
    @ApiOperation({ summary: 'Create a product variant (ADMIN only; logs IN movement if initialStock > 0)' })
    @ApiCreatedResponse({ type: AdminProductVariantResponseDto })
    create(
        @Param('productId', ParseUUIDPipe) productId: string,
        @Body() dto: CreateProductVariantDto,
        @CurrentUser() user: AuthenticatedUserProfile,
    ): Promise<AdminProductVariantResponseDto> {
        return this.productVariantService.create(productId, dto, user.id);
    }

    @Patch(':variantId')
    @Can(ProductPolicy, 'update')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @ApiNotFoundResponse({ description: 'Product or variant not found' })
    @ApiConflictResponse({ description: 'Variant SKU or size/color combination already exists' })
    @ApiOperation({ summary: 'Update a product variant metadata without changing stock (ADMIN only)' })
    @ApiOkResponse({ type: AdminProductVariantResponseDto })
    update(
        @Param('productId', ParseUUIDPipe) productId: string,
        @Param('variantId', ParseUUIDPipe) variantId: string,
        @Body() dto: UpdateProductVariantDto,
    ): Promise<AdminProductVariantResponseDto> {
        return this.productVariantService.update(productId, variantId, dto);
    }

    @Delete(':variantId')
    @Can(ProductPolicy, 'delete')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @ApiNotFoundResponse({ description: 'Product or variant not found' })
    @ApiOperation({ summary: 'Soft delete a product variant (ADMIN only)' })
    @ApiOkResponse({ type: AdminProductVariantResponseDto })
    delete(
        @Param('productId', ParseUUIDPipe) productId: string,
        @Param('variantId', ParseUUIDPipe) variantId: string,
    ): Promise<AdminProductVariantResponseDto> {
        return this.productVariantService.delete(productId, variantId);
    }
}
