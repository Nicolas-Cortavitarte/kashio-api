import { Injectable, NotFoundException } from "@nestjs/common";
import { ProductRepository } from "./products.repository";
import { ProductImageRepository } from "./product-images.repository";
import { CreateProductImageDto } from "./dto/create-product-image.dto";
import { UpdateProductImageDto } from "./dto/update-product-image.dto";
import { ProductImageResponseDto } from "./dto/product-image-response.dto";

@Injectable()
export class ProductImageService {
    constructor(
        private readonly productImageRepository: ProductImageRepository,
        private readonly productRepository: ProductRepository,
    ) { }

    async findManyPublic(productId: string): Promise<ProductImageResponseDto[]> {
        const product = await this.productRepository.findPublicById(productId);
        if (!product) {
            throw new NotFoundException('Product not found');
        }

        const images = await this.productImageRepository.findManyByProductId(productId);
        return images.map((image) => ProductImageResponseDto.fromEntity(image));
    }

    async create(productId: string, dto: CreateProductImageDto): Promise<ProductImageResponseDto> {
        const product = await this.productRepository.findAdminById(productId);
        if (!product) {
            throw new NotFoundException('Product not found');
        }

        const created = await this.productImageRepository.create({
            productId,
            url: dto.url.trim(),
            isPrimary: dto.isPrimary ?? false,
            sortOrder: dto.sortOrder ?? 0,
        });

        return ProductImageResponseDto.fromEntity(created);
    }

    async update(
        productId: string,
        imageId: string,
        dto: UpdateProductImageDto,
    ): Promise<ProductImageResponseDto> {
        await this.ensureProductAndImageExist(productId, imageId);

        const updated = await this.productImageRepository.update(imageId, productId, {
            url: dto.url?.trim(),
            isPrimary: dto.isPrimary,
            sortOrder: dto.sortOrder,
        });

        return ProductImageResponseDto.fromEntity(updated);
    }

    async delete(productId: string, imageId: string): Promise<ProductImageResponseDto> {
        await this.ensureProductAndImageExist(productId, imageId);

        const deleted = await this.productImageRepository.delete(imageId);
        return ProductImageResponseDto.fromEntity(deleted);
    }

    private async ensureProductAndImageExist(productId: string, imageId: string): Promise<void> {
        const [product, image] = await Promise.all([
            this.productRepository.findAdminById(productId),
            this.productImageRepository.findByIdAndProductId(imageId, productId),
        ]);

        if (!product) {
            throw new NotFoundException('Product not found');
        }

        if (!image) {
            throw new NotFoundException('Product image not found');
        }
    }
}
