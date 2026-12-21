import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Query,
} from "@nestjs/common";
import { Public } from "@nestjs/authentication";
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
import { ProductService } from "./products.service";
import { ProductPolicy } from "./policies/product.policy";
import { AdminProductQueryDto, ProductQueryDto } from "./dto/product-query.dto";
import {
    AdminProductResponseDto,
    PaginatedAdminProductsResponseDto,
    PaginatedProductsResponseDto,
    ProductResponseDto,
} from "./dto/product-response.dto";
import { CreateProductDto } from "./dto/create-product.dto";
import { UpdateProductDto } from "./dto/update-product.dto";

@ApiTags('Products')
@Controller('products')
export class ProductController {
    constructor(private readonly productService: ProductService) { }

    @Get()
    @Public()
    @ApiOperation({ summary: 'List active products for public catalog' })
    @ApiOkResponse({ type: PaginatedProductsResponseDto })
    findManyPublic(@Query() query: ProductQueryDto): Promise<PaginatedProductsResponseDto> {
        return this.productService.findManyPublic(query);
    }

    @Get('admin')
    @Can(ProductPolicy, 'readAdmin')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @ApiOperation({ summary: 'List all products including costPrice and inactive (ADMIN only)' })
    @ApiOkResponse({ type: PaginatedAdminProductsResponseDto })
    findManyAdmin(@Query() query: AdminProductQueryDto): Promise<PaginatedAdminProductsResponseDto> {
        return this.productService.findManyAdmin(query);
    }

    @Get('admin/:id')
    @Can(ProductPolicy, 'readAdmin')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @ApiNotFoundResponse({ description: 'Product not found' })
    @ApiOperation({ summary: 'Get product details by ID including costPrice (ADMIN only)' })
    @ApiOkResponse({ type: AdminProductResponseDto })
    findAdminById(@Param('id', ParseUUIDPipe) id: string): Promise<AdminProductResponseDto> {
        return this.productService.findAdminById(id);
    }

    @Get(':slug')
    @Public()
    @ApiNotFoundResponse({ description: 'Product not found' })
    @ApiOperation({ summary: 'Get active product details by slug' })
    @ApiOkResponse({ type: ProductResponseDto })
    findPublicBySlug(@Param('slug') slug: string): Promise<ProductResponseDto> {
        return this.productService.findPublicBySlug(slug);
    }

    @Post()
    @Can(ProductPolicy, 'create')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @ApiNotFoundResponse({ description: 'Category not found' })
    @ApiConflictResponse({ description: 'Product slug is already registered' })
    @ApiOperation({ summary: 'Create a new product (ADMIN only)' })
    @ApiCreatedResponse({ type: AdminProductResponseDto })
    create(@Body() dto: CreateProductDto): Promise<AdminProductResponseDto> {
        return this.productService.create(dto);
    }

    @Patch(':id')
    @Can(ProductPolicy, 'update')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @ApiNotFoundResponse({ description: 'Product or category not found' })
    @ApiConflictResponse({ description: 'Product slug is already registered' })
    @ApiOperation({ summary: 'Update a product (ADMIN only)' })
    @ApiOkResponse({ type: AdminProductResponseDto })
    update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() dto: UpdateProductDto,
    ): Promise<AdminProductResponseDto> {
        return this.productService.update(id, dto);
    }

    @Delete(':id')
    @Can(ProductPolicy, 'delete')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @ApiNotFoundResponse({ description: 'Product not found' })
    @ApiOperation({ summary: 'Soft delete a product (ADMIN only)' })
    @ApiOkResponse({ type: AdminProductResponseDto })
    delete(@Param('id', ParseUUIDPipe) id: string): Promise<AdminProductResponseDto> {
        return this.productService.delete(id);
    }
}
