import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ProductImageEntity } from './dto/product-image-response.dto';
import type { AdminProductEntity, PublicProductEntity } from './dto/product-response.dto';
import type { ProductImageRepository } from './product-images.repository';
import { ProductImageService } from './product-images.service';
import type { ProductRepository } from './products.repository';

describe('ProductImageService', () => {
  const publicProduct: PublicProductEntity = {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    categoryId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'Nike Air Force 1',
    slug: 'nike-air-force-1',
    description: null,
    basePrice: new Prisma.Decimal('399.90'),
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const adminProduct: AdminProductEntity = {
    ...publicProduct,
    costPrice: new Prisma.Decimal('220.00'),
  };

  const sampleImage: ProductImageEntity = {
    id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    productId: publicProduct.id,
    url: 'https://cdn.example.com/products/air-force-1.webp',
    isPrimary: true,
    sortOrder: 0,
    createdAt: new Date(),
  };

  let imageRepository: {
    findManyByProductId: jest.Mock;
    findByIdAndProductId: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
  };
  let productRepository: {
    findPublicById: jest.Mock;
    findAdminById: jest.Mock;
  };
  let service: ProductImageService;

  beforeEach(() => {
    imageRepository = {
      findManyByProductId: jest.fn(),
      findByIdAndProductId: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    productRepository = {
      findPublicById: jest.fn(),
      findAdminById: jest.fn(),
    };

    service = new ProductImageService(
      imageRepository as unknown as ProductImageRepository,
      productRepository as unknown as ProductRepository,
    );
  });

  it('lists images for an active public product using findPublicById', async () => {
    productRepository.findPublicById.mockResolvedValue(publicProduct);
    imageRepository.findManyByProductId.mockResolvedValue([sampleImage]);

    const result = await service.findManyPublic(publicProduct.id);

    expect(productRepository.findPublicById).toHaveBeenCalledWith(publicProduct.id);
    expect(productRepository.findAdminById).not.toHaveBeenCalled();
    expect(result[0].url).toBe(sampleImage.url);
  });

  it('throws NotFoundException when listing images for inactive/missing product', async () => {
    productRepository.findPublicById.mockResolvedValue(null);

    await expect(service.findManyPublic(publicProduct.id)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('creates an image with trimmed url and defaults', async () => {
    productRepository.findAdminById.mockResolvedValue(adminProduct);
    imageRepository.create.mockResolvedValue(sampleImage);

    const result = await service.create(publicProduct.id, {
      url: '  https://cdn.example.com/products/air-force-1.webp  ',
    });

    expect(imageRepository.create).toHaveBeenCalledWith({
      productId: publicProduct.id,
      url: 'https://cdn.example.com/products/air-force-1.webp',
      isPrimary: false,
      sortOrder: 0,
    });
    expect(result.url).toBe(sampleImage.url);
  });

  it('prevents updating an image that does not belong to productId', async () => {
    productRepository.findAdminById.mockResolvedValue(adminProduct);
    imageRepository.findByIdAndProductId.mockResolvedValue(null);

    await expect(
      service.update(publicProduct.id, sampleImage.id, { sortOrder: 2 }),
    ).rejects.toThrow(NotFoundException);
    expect(imageRepository.update).not.toHaveBeenCalled();
  });

  it('deletes an image when product and image match', async () => {
    productRepository.findAdminById.mockResolvedValue(adminProduct);
    imageRepository.findByIdAndProductId.mockResolvedValue(sampleImage);
    imageRepository.delete.mockResolvedValue(sampleImage);

    const result = await service.delete(publicProduct.id, sampleImage.id);

    expect(imageRepository.delete).toHaveBeenCalledWith(sampleImage.id);
    expect(result.id).toBe(sampleImage.id);
  });
});
