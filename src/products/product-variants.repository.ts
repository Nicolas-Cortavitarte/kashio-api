import { Injectable } from "@nestjs/common";
import { MovementType } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type {
    AdminProductVariantEntity,
    PublicProductVariantEntity,
} from "./dto/product-variant-response.dto";

const PUBLIC_VARIANT_SELECT = {
    id: true,
    productId: true,
    sku: true,
    size: true,
    color: true,
    stock: true,
    priceOverride: true,
    createdAt: true,
    updatedAt: true,
} as const;

const ADMIN_VARIANT_SELECT = {
    ...PUBLIC_VARIANT_SELECT,
    minStock: true,
} as const;

@Injectable()
export class ProductVariantRepository {
    constructor(private readonly prisma: PrismaService) { }

    findManyPublicByProductId(productId: string): Promise<PublicProductVariantEntity[]> {
        return this.prisma.productVariant.findMany({
            where: { productId, deletedAt: null },
            orderBy: [{ color: 'asc' }, { size: 'asc' }],
            select: PUBLIC_VARIANT_SELECT,
        });
    }

    findManyAdminByProductId(productId: string): Promise<AdminProductVariantEntity[]> {
        return this.prisma.productVariant.findMany({
            where: { productId, deletedAt: null },
            orderBy: [{ color: 'asc' }, { size: 'asc' }],
            select: ADMIN_VARIANT_SELECT,
        });
    }

    findByIdAndProductId(
        id: string,
        productId: string,
    ): Promise<AdminProductVariantEntity | null> {
        return this.prisma.productVariant.findFirst({
            where: { id, productId, deletedAt: null },
            select: ADMIN_VARIANT_SELECT,
        });
    }

    findActiveBySku(sku: string): Promise<{ id: string; sku: string } | null> {
        return this.prisma.productVariant.findFirst({
            where: { sku, deletedAt: null },
            select: { id: true, sku: true },
        });
    }

    findActiveByCombo(
        productId: string,
        size: string,
        color: string,
    ): Promise<{ id: string } | null> {
        return this.prisma.productVariant.findFirst({
            where: { productId, size, color, deletedAt: null },
            select: { id: true },
        });
    }

    create(data: {
        productId: string;
        sku: string;
        size: string;
        color: string;
        initialStock: number;
        minStock: number;
        priceOverride: number | null;
        userId: string;
    }): Promise<AdminProductVariantEntity> {
        return this.prisma.$transaction(async (tx) => {
            const variant = await tx.productVariant.create({
                data: {
                    productId: data.productId,
                    sku: data.sku,
                    size: data.size,
                    color: data.color,
                    stock: data.initialStock,
                    minStock: data.minStock,
                    priceOverride: data.priceOverride,
                },
                select: ADMIN_VARIANT_SELECT,
            });

            if (data.initialStock > 0) {
                await tx.inventoryMovement.create({
                    data: {
                        variantId: variant.id,
                        userId: data.userId,
                        type: MovementType.IN,
                        quantity: data.initialStock,
                        stockBefore: 0,
                        stockAfter: data.initialStock,
                        reason: 'Initial stock on variant creation',
                    },
                });
            }

            return variant;
        });
    }

    update(
        id: string,
        data: {
            sku?: string;
            size?: string;
            color?: string;
            minStock?: number;
            priceOverride?: number | null;
        },
    ): Promise<AdminProductVariantEntity> {
        return this.prisma.productVariant.update({
            where: { id },
            data,
            select: ADMIN_VARIANT_SELECT,
        });
    }

    softDelete(id: string): Promise<AdminProductVariantEntity> {
        return this.prisma.productVariant.update({
            where: { id },
            data: { deletedAt: new Date() },
            select: ADMIN_VARIANT_SELECT,
        });
    }
}
