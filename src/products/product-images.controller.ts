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
import { Public } from "@nestjs/authentication";
import { Can } from "@nestjs/authorization";
import {
    ApiBearerAuth,
    ApiCreatedResponse,
    ApiForbiddenResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiTags,
    ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { ProductPolicy } from "./policies/product.policy";
import { ProductImageService } from "./product-images.service";
import { CreateProductImageDto } from "./dto/create-product-image.dto";
import { UpdateProductImageDto } from "./dto/update-product-image.dto";
import { ProductImageResponseDto } from "./dto/product-image-response.dto";

@ApiTags('Product Images')
@Controller('products/:productId/images')
export class ProductImageController {
    constructor(private readonly productImageService: ProductImageService) { }

    @Get()
    @Public()
    @ApiOperation({ summary: 'List images of an active product ordered by sortOrder' })
    @ApiNotFoundResponse({ description: 'Product not found' })
    @ApiOkResponse({ type: ProductImageResponseDto, isArray: true })
    findManyPublic(
        @Param('productId', ParseUUIDPipe) productId: string,
    ): Promise<ProductImageResponseDto[]> {
        return this.productImageService.findManyPublic(productId);
    }

    @Post()
    @Can(ProductPolicy, 'create')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @ApiNotFoundResponse({ description: 'Product not found' })
    @ApiOperation({ summary: 'Add an image to a product (ADMIN only)' })
    @ApiCreatedResponse({ type: ProductImageResponseDto })
    create(
        @Param('productId', ParseUUIDPipe) productId: string,
        @Body() dto: CreateProductImageDto,
    ): Promise<ProductImageResponseDto> {
        return this.productImageService.create(productId, dto);
    }

    @Patch(':imageId')
    @Can(ProductPolicy, 'update')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @ApiNotFoundResponse({ description: 'Product or image not found' })
    @ApiOperation({ summary: 'Update a product image (ADMIN only)' })
    @ApiOkResponse({ type: ProductImageResponseDto })
    update(
        @Param('productId', ParseUUIDPipe) productId: string,
        @Param('imageId', ParseUUIDPipe) imageId: string,
        @Body() dto: UpdateProductImageDto,
    ): Promise<ProductImageResponseDto> {
        return this.productImageService.update(productId, imageId, dto);
    }

    @Delete(':imageId')
    @Can(ProductPolicy, 'delete')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @ApiNotFoundResponse({ description: 'Product or image not found' })
    @ApiOperation({ summary: 'Delete a product image (ADMIN only)' })
    @ApiOkResponse({ type: ProductImageResponseDto })
    delete(
        @Param('productId', ParseUUIDPipe) productId: string,
        @Param('imageId', ParseUUIDPipe) imageId: string,
    ): Promise<ProductImageResponseDto> {
        return this.productImageService.delete(productId, imageId);
    }
}
