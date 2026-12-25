import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { ProductImageEntity } from "./dto/product-image-response.dto";

const IMAGE_SELECT = {
    id: true,
    productId: true,
    url: true,
    isPrimary: true,
    sortOrder: true,
    createdAt: true,
} as const;

@Injectable()
export class ProductImageRepository {
    constructor(private readonly prisma: PrismaService) { }

    findManyByProductId(productId: string): Promise<ProductImageEntity[]> {
        return this.prisma.productImage.findMany({
            where: { productId },
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
            select: IMAGE_SELECT,
        });
    }

    findByIdAndProductId(id: string, productId: string): Promise<ProductImageEntity | null> {
        return this.prisma.productImage.findFirst({
            where: { id, productId },
            select: IMAGE_SELECT,
        });
    }

    create(data: {
        productId: string;
        url: string;
        isPrimary: boolean;
        sortOrder: number;
    }): Promise<ProductImageEntity> {
        return this.prisma.$transaction(async (tx) => {
            if (data.isPrimary) {
                await tx.productImage.updateMany({
                    where: { productId: data.productId, isPrimary: true },
                    data: { isPrimary: false },
                });
            }

            return tx.productImage.create({
                data,
                select: IMAGE_SELECT,
            });
        });
    }

    update(
        id: string,
        productId: string,
        data: { url?: string; isPrimary?: boolean; sortOrder?: number },
    ): Promise<ProductImageEntity> {
        return this.prisma.$transaction(async (tx) => {
            if (data.isPrimary === true) {
                await tx.productImage.updateMany({
                    where: { productId, isPrimary: true, id: { not: id } },
                    data: { isPrimary: false },
                });
            }

            return tx.productImage.update({
                where: { id },
                data,
                select: IMAGE_SELECT,
            });
        });
    }

    delete(id: string): Promise<ProductImageEntity> {
        return this.prisma.productImage.delete({
            where: { id },
            select: IMAGE_SELECT,
        });
    }
}
