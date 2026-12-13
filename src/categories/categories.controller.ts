import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiConflictResponse, ApiCreatedResponse, ApiForbiddenResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from "@nestjs/swagger";
import { CategoryService } from "./categories.service";
import { Public } from "@nestjs/authentication";
import { CategoryResponseDto } from "./dto/category-response.dto";
import { CategoryPolicy } from "./policies/category.policy";
import { CreateCategoryDto } from "./dto/create-category.dto";
import { Can } from "@nestjs/authorization";
import { UpdateCategoryDto } from "./dto/update-category.dto";

@ApiTags('Category')
@Controller('categories')
export class CategoryController {
    constructor(private readonly categoryService: CategoryService) { }

    @Get()
    @Public()
    @ApiOperation({ summary: 'List all Categories' })
    @ApiOkResponse({ type: CategoryResponseDto, isArray: true })
    findAll(): Promise<CategoryResponseDto[]> {
        return this.categoryService.findAll();
    }

    @Post()
    @Can(CategoryPolicy, 'create')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @ApiOperation({ summary: 'Create a new category (ADMIN only)' })
    @ApiCreatedResponse({ type: CategoryResponseDto })
    @ApiConflictResponse({ description: 'Category is already registered' })
    create(@Body() dto: CreateCategoryDto): Promise<CategoryResponseDto> {
        return this.categoryService.create(dto);
    }

    @Patch(':id')
    @Can(CategoryPolicy, 'update')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @ApiOperation({ summary: 'Update a category (ADMIN only)' })
    @ApiNotFoundResponse({ description: 'Category not found' })
    @ApiConflictResponse({ description: 'Category is already registered' })
    @ApiOkResponse({ type: CategoryResponseDto })
    update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCategoryDto): Promise<CategoryResponseDto> {
        return this.categoryService.update(id, dto);
    }

    @Delete(':id')
    @ApiBearerAuth()
    @ApiUnauthorizedResponse({ description: 'Authentication required' })
    @ApiForbiddenResponse({ description: 'Admin role required' })
    @Can(CategoryPolicy, 'delete')
    @ApiOperation({ summary: 'Delete a category (ADMIN only)' })
    @ApiNotFoundResponse({ description: 'Category not found' })
    @ApiConflictResponse({ description: 'Category has products' })
    @ApiOkResponse({ type: CategoryResponseDto })
    delete(@Param('id', ParseUUIDPipe) id: string): Promise<CategoryResponseDto> {
        return this.categoryService.delete(id);
    }
}