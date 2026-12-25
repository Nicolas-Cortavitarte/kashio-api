import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AdminProductEntity, PublicProductEntity } from './dto/product-response.dto';
import type {
  AdminProductVariantEntity,
  PublicProductVariantEntity,
} from './dto/product-variant-response.dto';
import type { ProductVariantRepository } from './product-variants.repository';
import { ProductVariantService } from './product-variants.service';
import type { ProductRepository } from './products.repository';

describe('ProductVariantService', () => {
  const adminUserId = '11111111-1111-4111-8111-111111111111';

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

  const publicVariant: PublicProductVariantEntity = {
    id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
    productId: publicProduct.id,
    sku: 'NK-AF1-42-WHT',
    size: '42',
    color: 'White',
    stock: 10,
    priceOverride: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const adminVariant: AdminProductVariantEntity = {
    ...publicVariant,
    minStock: 2,
  };

  let variantRepository: {
    findManyPublicByProductId: jest.Mock;
    findManyAdminByProductId: jest.Mock;
    findByIdAndProductId: jest.Mock;
    findActiveBySku: jest.Mock;
    findActiveByCombo: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    softDelete: jest.Mock;
  };
  let productRepository: {
    findPublicById: jest.Mock;
    findAdminById: jest.Mock;
  };
  let service: ProductVariantService;

  beforeEach(() => {
    variantRepository = {
      findManyPublicByProductId: jest.fn(),
      findManyAdminByProductId: jest.fn(),
      findByIdAndProductId: jest.fn(),
      findActiveBySku: jest.fn(),
      findActiveByCombo: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      softDelete: jest.fn(),
    };

    productRepository = {
      findPublicById: jest.fn(),
      findAdminById: jest.fn(),
    };

    service = new ProductVariantService(
      variantRepository as unknown as ProductVariantRepository,
      productRepository as unknown as ProductRepository,
    );
  });

  it('lists public variants without minStock and computes effectivePrice from basePrice', async () => {
    productRepository.findPublicById.mockResolvedValue(publicProduct);
    variantRepository.findManyPublicByProductId.mockResolvedValue([publicVariant]);

    const result = await service.findManyPublic(publicProduct.id);

    expect(result[0].effectivePrice).toBe(399.9);
    expect(result[0].priceOverride).toBeNull();
    expect('minStock' in result[0]).toBe(false);
  });

  it('uses priceOverride as effectivePrice when set', async () => {
    productRepository.findAdminById.mockResolvedValue(adminProduct);
    variantRepository.findManyAdminByProductId.mockResolvedValue([
      { ...adminVariant, priceOverride: new Prisma.Decimal('429.90') },
    ]);

    const result = await service.findManyAdmin(publicProduct.id);

    expect(result[0].priceOverride).toBe(429.9);
    expect(result[0].effectivePrice).toBe(429.9);
    expect(result[0].minStock).toBe(2);
  });

  it('creates a variant normalizing sku and forwarding initialStock and userId', async () => {
    productRepository.findAdminById.mockResolvedValue(adminProduct);
    variantRepository.findActiveBySku.mockResolvedValue(null);
    variantRepository.findActiveByCombo.mockResolvedValue(null);
    variantRepository.create.mockResolvedValue(adminVariant);

    await service.create(
      publicProduct.id,
      {
        sku: '  nk-af1-42-wht  ',
        size: ' 42 ',
        color: ' White ',
        initialStock: 10,
      },
      adminUserId,
    );

    expect(variantRepository.create).toHaveBeenCalledWith({
      productId: publicProduct.id,
      sku: 'NK-AF1-42-WHT',
      size: '42',
      color: 'White',
      initialStock: 10,
      minStock: 2,
      priceOverride: null,
      userId: adminUserId,
    });
  });

  it('throws ConflictException when creating duplicate SKU or size/color combo', async () => {
    productRepository.findAdminById.mockResolvedValue(adminProduct);
    variantRepository.findActiveBySku.mockResolvedValue({
      id: adminVariant.id,
      sku: adminVariant.sku,
    });
    variantRepository.findActiveByCombo.mockResolvedValue(null);

    await expect(
      service.create(
        publicProduct.id,
        { sku: 'NK-AF1-42-WHT', size: '42', color: 'White' },
        adminUserId,
      ),
    ).rejects.toThrow(ConflictException);

    variantRepository.findActiveBySku.mockResolvedValue(null);
    variantRepository.findActiveByCombo.mockResolvedValue({ id: adminVariant.id });

    await expect(
      service.create(
        publicProduct.id,
        { sku: 'NK-AF1-42-WHT2', size: '42', color: 'White' },
        adminUserId,
      ),
    ).rejects.toThrow(ConflictException);
    expect(variantRepository.create).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when updating a variant from another product', async () => {
    productRepository.findAdminById.mockResolvedValue(adminProduct);
    variantRepository.findByIdAndProductId.mockResolvedValue(null);

    await expect(
      service.update(publicProduct.id, adminVariant.id, { color: 'Black' }),
    ).rejects.toThrow(NotFoundException);
    expect(variantRepository.update).not.toHaveBeenCalled();
  });

  it('throws ConflictException on update when new size/color matches another variant', async () => {
    productRepository.findAdminById.mockResolvedValue(adminProduct);
    variantRepository.findByIdAndProductId.mockResolvedValue(adminVariant);
    variantRepository.findActiveByCombo.mockResolvedValue({
      id: '99999999-9999-4999-8999-999999999999',
    });

    await expect(
      service.update(publicProduct.id, adminVariant.id, { size: '43' }),
    ).rejects.toThrow(ConflictException);
    expect(variantRepository.update).not.toHaveBeenCalled();
  });

  it('soft deletes an existing variant', async () => {
    productRepository.findAdminById.mockResolvedValue(adminProduct);
    variantRepository.findByIdAndProductId.mockResolvedValue(adminVariant);
    variantRepository.softDelete.mockResolvedValue(adminVariant);

    await service.delete(publicProduct.id, adminVariant.id);

    expect(variantRepository.softDelete).toHaveBeenCalledWith(adminVariant.id);
  });
});
