import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { ProductRepository } from "./products.repository";
import { ProductVariantRepository } from "./product-variants.repository";
import { CreateProductVariantDto } from "./dto/create-product-variant.dto";
import { UpdateProductVariantDto } from "./dto/update-product-variant.dto";
import {
    AdminProductVariantResponseDto,
    ProductVariantResponseDto,
} from "./dto/product-variant-response.dto";

@Injectable()
export class ProductVariantService {
    constructor(
        private readonly productVariantRepository: ProductVariantRepository,
        private readonly productRepository: ProductRepository,
    ) { }

    async findManyPublic(productId: string): Promise<ProductVariantResponseDto[]> {
        const product = await this.productRepository.findPublicById(productId);
        if (!product) {
            throw new NotFoundException('Product not found');
        }

        const variants = await this.productVariantRepository.findManyPublicByProductId(productId);
        return variants.map((variant) =>
            ProductVariantResponseDto.fromEntity(variant, product.basePrice),
        );
    }

    async findManyAdmin(productId: string): Promise<AdminProductVariantResponseDto[]> {
        const product = await this.productRepository.findAdminById(productId);
        if (!product) {
            throw new NotFoundException('Product not found');
        }

        const variants = await this.productVariantRepository.findManyAdminByProductId(productId);
        return variants.map((variant) =>
            AdminProductVariantResponseDto.fromEntity(variant, product.basePrice),
        );
    }

    async create(
        productId: string,
        dto: CreateProductVariantDto,
        userId: string,
    ): Promise<AdminProductVariantResponseDto> {
        const product = await this.productRepository.findAdminById(productId);
        if (!product) {
            throw new NotFoundException('Product not found');
        }

        const sku = dto.sku.trim().toUpperCase();
        const size = dto.size.trim();
        const color = dto.color.trim();

        const [existingSku, existingCombo] = await Promise.all([
            this.productVariantRepository.findActiveBySku(sku),
            this.productVariantRepository.findActiveByCombo(productId, size, color),
        ]);

        if (existingSku) {
            throw new ConflictException('Variant SKU is already registered');
        }

        if (existingCombo) {
            throw new ConflictException('Variant with this size and color already exists');
        }

        const created = await this.productVariantRepository.create({
            productId,
            sku,
            size,
            color,
            initialStock: dto.initialStock ?? 0,
            minStock: dto.minStock ?? 2,
            priceOverride: dto.priceOverride ?? null,
            userId,
        });

        return AdminProductVariantResponseDto.fromEntity(created, product.basePrice);
    }

    async update(
        productId: string,
        variantId: string,
        dto: UpdateProductVariantDto,
    ): Promise<AdminProductVariantResponseDto> {
        const { product, variant } = await this.ensureProductAndVariantExist(
            productId,
            variantId,
        );

        const sku = dto.sku?.trim().toUpperCase();
        const size = dto.size?.trim();
        const color = dto.color?.trim();

        if (sku && sku !== variant.sku) {
            const existingSku = await this.productVariantRepository.findActiveBySku(sku);
            if (existingSku) {
                throw new ConflictException('Variant SKU is already registered');
            }
        }

        const nextSize = size ?? variant.size;
        const nextColor = color ?? variant.color;
        if (nextSize !== variant.size || nextColor !== variant.color) {
            const existingCombo = await this.productVariantRepository.findActiveByCombo(
                productId,
                nextSize,
                nextColor,
            );
            if (existingCombo && existingCombo.id !== variantId) {
                throw new ConflictException('Variant with this size and color already exists');
            }
        }

        const updated = await this.productVariantRepository.update(variantId, {
            sku,
            size,
            color,
            minStock: dto.minStock,
            priceOverride: dto.priceOverride,
        });

        return AdminProductVariantResponseDto.fromEntity(updated, product.basePrice);
    }

    async delete(
        productId: string,
        variantId: string,
    ): Promise<AdminProductVariantResponseDto> {
        const { product } = await this.ensureProductAndVariantExist(productId, variantId);

        const deleted = await this.productVariantRepository.softDelete(variantId);
        return AdminProductVariantResponseDto.fromEntity(deleted, product.basePrice);
    }

    private async ensureProductAndVariantExist(productId: string, variantId: string) {
        const [product, variant] = await Promise.all([
            this.productRepository.findAdminById(productId),
            this.productVariantRepository.findByIdAndProductId(variantId, productId),
        ]);

        if (!product) {
            throw new NotFoundException('Product not found');
        }

        if (!variant) {
            throw new NotFoundException('Product variant not found');
        }

        return { product, variant };
    }
}
