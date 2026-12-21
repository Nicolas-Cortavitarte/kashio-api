import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { ProductRepository } from "./products.repository";
import { CategoryRepository } from "../categories/categories.repository";
import { AdminProductQueryDto, ProductQueryDto } from "./dto/product-query.dto";
import {
    AdminProductResponseDto,
    PaginatedAdminProductsResponseDto,
    PaginatedProductsResponseDto,
    PaginationMetaDto,
    ProductResponseDto,
} from "./dto/product-response.dto";
import { CreateProductDto } from "./dto/create-product.dto";
import { UpdateProductDto } from "./dto/update-product.dto";
import { slugify } from "../common/utils/slugify.util";

const PRODUCT_SLUG_MAX_LENGTH = 180;

@Injectable()
export class ProductService {
    constructor(
        private readonly productRepository: ProductRepository,
        private readonly categoryRepository: CategoryRepository,
    ) { }

    async findManyPublic(query: ProductQueryDto): Promise<PaginatedProductsResponseDto> {
        const page = query.page ?? 1;
        const limit = query.limit ?? 20;
        const { items, total } = await this.productRepository.findManyPublic(query);

        return {
            data: items.map((item) => ProductResponseDto.fromEntity(item)),
            meta: this.buildMeta(total, page, limit),
        };
    }

    async findManyAdmin(query: AdminProductQueryDto): Promise<PaginatedAdminProductsResponseDto> {
        const page = query.page ?? 1;
        const limit = query.limit ?? 20;
        const { items, total } = await this.productRepository.findManyAdmin(query);

        return {
            data: items.map((item) => AdminProductResponseDto.fromEntity(item)),
            meta: this.buildMeta(total, page, limit),
        };
    }

    async findPublicBySlug(slug: string): Promise<ProductResponseDto> {
        const product = await this.productRepository.findPublicSlug(slug);

        if (!product) {
            throw new NotFoundException('Product not found');
        }

        return ProductResponseDto.fromEntity(product);
    }

    async findAdminById(id: string): Promise<AdminProductResponseDto> {
        const product = await this.productRepository.findAdminById(id);

        if (!product) {
            throw new NotFoundException('Product not found');
        }

        return AdminProductResponseDto.fromEntity(product);
    }

    async create(dto: CreateProductDto): Promise<AdminProductResponseDto> {
        const name = dto.name.trim();
        const slug = dto.slug ? dto.slug.trim() : slugify(name, PRODUCT_SLUG_MAX_LENGTH, 'product');

        const [existingCategory, existingActiveSlug] = await Promise.all([
            this.categoryRepository.findById(dto.categoryId),
            this.productRepository.findActiveBySlug(slug),
        ]);

        if (!existingCategory) {
            throw new NotFoundException('Category not found');
        }

        if (existingActiveSlug) {
            throw new ConflictException('Product slug is already registered');
        }

        const createdProduct = await this.productRepository.create({
            categoryId: dto.categoryId,
            name,
            slug,
            description: dto.description?.trim(),
            basePrice: dto.basePrice,
            costPrice: dto.costPrice,
            isActive: dto.isActive,
        });

        return AdminProductResponseDto.fromEntity(createdProduct);
    }

    async update(id: string, dto: UpdateProductDto): Promise<AdminProductResponseDto> {
        const existingProduct = await this.productRepository.findAdminById(id);

        if (!existingProduct) {
            throw new NotFoundException('Product not found');
        }

        if (dto.categoryId && dto.categoryId !== existingProduct.categoryId) {
            const category = await this.categoryRepository.findById(dto.categoryId);
            if (!category) {
                throw new NotFoundException('Category not found');
            }
        }

        const name = dto.name?.trim();
        const slug =
            dto.slug !== undefined
                ? dto.slug?.trim()
                : name
                    ? slugify(name, PRODUCT_SLUG_MAX_LENGTH, 'product')
                    : undefined;

        if (slug && slug !== existingProduct.slug) {
            const productWithSlug = await this.productRepository.findActiveBySlug(slug);
            if (productWithSlug) {
                throw new ConflictException('Product slug is already registered');
            }
        }

        const updatedProduct = await this.productRepository.update(id, {
            categoryId: dto.categoryId,
            name,
            slug,
            description: dto.description?.trim(),
            basePrice: dto.basePrice,
            costPrice: dto.costPrice,
            isActive: dto.isActive,
        });

        return AdminProductResponseDto.fromEntity(updatedProduct);
    }

    async delete(id: string): Promise<AdminProductResponseDto> {
        const existingProduct = await this.productRepository.findAdminById(id);

        if (!existingProduct) {
            throw new NotFoundException('Product not found');
        }

        const deletedProduct = await this.productRepository.softDelete(id);

        return AdminProductResponseDto.fromEntity(deletedProduct);
    }

    private buildMeta(total: number, page: number, limit: number): PaginationMetaDto {
        return {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        };
    }
}
