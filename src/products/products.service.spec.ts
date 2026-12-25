import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { CategoryRepository } from '../categories/categories.repository';
import type {
  AdminProductEntity,
  PublicProductEntity,
} from './dto/product-response.dto';
import type { ProductRepository } from './products.repository';
import { ProductService } from './products.service';

describe('ProductService', () => {
  const sampleCategory = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'Zapatillas',
    slug: 'zapatillas',
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
  };

  const publicProduct: PublicProductEntity = {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    categoryId: sampleCategory.id,
    name: 'Nike Air Force 1',
    slug: 'nike-air-force-1',
    description: 'Classic sneakers',
    basePrice: new Prisma.Decimal('399.90'),
    isActive: true,
    createdAt: new Date('2026-12-02T00:00:00.000Z'),
    updatedAt: new Date('2026-12-02T00:00:00.000Z'),
  };

  const adminProduct: AdminProductEntity = {
    ...publicProduct,
    costPrice: new Prisma.Decimal('220.00'),
  };

  let productRepository: {
    findManyPublic: jest.Mock;
    findManyAdmin: jest.Mock;
    findPublicSlug: jest.Mock;
    findPublicById: jest.Mock;
    findAdminById: jest.Mock;
    findActiveBySlug: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    softDelete: jest.Mock;
  };
  let categoryRepository: {
    findById: jest.Mock;
  };
  let service: ProductService;

  beforeEach(() => {
    productRepository = {
      findManyPublic: jest.fn(),
      findManyAdmin: jest.fn(),
      findPublicSlug: jest.fn(),
      findPublicById: jest.fn(),
      findAdminById: jest.fn(),
      findActiveBySlug: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      softDelete: jest.fn(),
    };

    categoryRepository = {
      findById: jest.fn(),
    };

    service = new ProductService(
      productRepository as unknown as ProductRepository,
      categoryRepository as unknown as CategoryRepository,
    );
  });

  it('returns paginated public products without costPrice', async () => {
    productRepository.findManyPublic.mockResolvedValue({
      items: [publicProduct],
      total: 21,
    });

    const result = await service.findManyPublic({ page: 1, limit: 20 });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].basePrice).toBe(399.9);
    expect(result.data[0].name).toBe('Nike Air Force 1');
    expect('costPrice' in result.data[0]).toBe(false);
    expect(result.meta).toEqual({
      total: 21,
      page: 1,
      limit: 20,
      totalPages: 2,
    });
  });

  it('returns paginated admin products including costPrice', async () => {
    productRepository.findManyAdmin.mockResolvedValue({
      items: [adminProduct],
      total: 1,
    });

    const result = await service.findManyAdmin({ isActive: true });

    expect(result.data[0].basePrice).toBe(399.9);
    expect(result.data[0].costPrice).toBe(220);
    expect(result.meta).toEqual({
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });
  });

  it('throws NotFoundException when public product slug is not found', async () => {
    productRepository.findPublicSlug.mockResolvedValue(null);

    await expect(service.findPublicBySlug('missing-slug')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('creates a product with auto-generated slug when category exists', async () => {
    categoryRepository.findById.mockResolvedValue(sampleCategory);
    productRepository.findActiveBySlug.mockResolvedValue(null);
    productRepository.create.mockResolvedValue(adminProduct);

    const result = await service.create({
      categoryId: sampleCategory.id,
      name: '  Nike Air Force 1  ',
      description: '  Classic sneakers  ',
      basePrice: 399.9,
      costPrice: 220,
    });

    expect(productRepository.findActiveBySlug).toHaveBeenCalledWith('nike-air-force-1');
    expect(productRepository.create).toHaveBeenCalledWith({
      categoryId: sampleCategory.id,
      name: 'Nike Air Force 1',
      slug: 'nike-air-force-1',
      description: 'Classic sneakers',
      basePrice: 399.9,
      costPrice: 220,
      isActive: undefined,
    });
    expect(result.costPrice).toBe(220);
  });

  it('throws NotFoundException when creating a product with missing category', async () => {
    categoryRepository.findById.mockResolvedValue(null);
    productRepository.findActiveBySlug.mockResolvedValue(null);

    await expect(
      service.create({
        categoryId: sampleCategory.id,
        name: 'Nike Air Force 1',
        basePrice: 399.9,
        costPrice: 220,
      }),
    ).rejects.toThrow(NotFoundException);
    expect(productRepository.create).not.toHaveBeenCalled();
  });

  it('throws ConflictException when creating a product with duplicate active slug', async () => {
    categoryRepository.findById.mockResolvedValue(sampleCategory);
    productRepository.findActiveBySlug.mockResolvedValue(adminProduct);

    await expect(
      service.create({
        categoryId: sampleCategory.id,
        name: 'Nike Air Force 1',
        basePrice: 399.9,
        costPrice: 220,
      }),
    ).rejects.toThrow(ConflictException);
    expect(productRepository.create).not.toHaveBeenCalled();
  });

  it('throws BadRequestException when name cannot produce a valid slug', async () => {
    await expect(
      service.create({
        categoryId: sampleCategory.id,
        name: '!!!',
        basePrice: 100,
        costPrice: 50,
      }),
    ).rejects.toThrow(BadRequestException);
    expect(productRepository.create).not.toHaveBeenCalled();
  });

  it('validates categoryId change and uses findActiveBySlug on update', async () => {
    productRepository.findAdminById.mockResolvedValue(adminProduct);
    categoryRepository.findById.mockResolvedValue(null);

    await expect(
      service.update(adminProduct.id, {
        categoryId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      }),
    ).rejects.toThrow(NotFoundException);

    categoryRepository.findById.mockResolvedValue(sampleCategory);
    productRepository.findActiveBySlug.mockResolvedValue({
      ...adminProduct,
      id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      slug: 'nuevo-modelo',
    });

    await expect(
      service.update(adminProduct.id, { name: 'Nuevo Modelo' }),
    ).rejects.toThrow(ConflictException);
    expect(productRepository.findActiveBySlug).toHaveBeenCalledWith('nuevo-modelo');
    expect(productRepository.findPublicSlug).not.toHaveBeenCalled();
  });

  it('soft deletes an existing product', async () => {
    productRepository.findAdminById.mockResolvedValue(adminProduct);
    productRepository.softDelete.mockResolvedValue({
      ...adminProduct,
      isActive: false,
    });

    const result = await service.delete(adminProduct.id);

    expect(productRepository.softDelete).toHaveBeenCalledWith(adminProduct.id);
    expect(result.isActive).toBe(false);
  });
});
