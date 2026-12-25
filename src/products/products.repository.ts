import { Injectable } from "@nestjs/common";
import { AdminProductEntity, PublicProductEntity } from "./dto/product-response.dto";
import { PrismaService } from "../prisma/prisma.service";
import { AdminProductQueryDto, ProductQueryDto } from "./dto/product-query.dto";
import { Prisma } from "@prisma/client";

const PUBLIC_PRODUCT_SELECT = {
    id: true,
    categoryId: true,
    name: true,
    slug: true,
    description: true,
    basePrice: true,
    isActive: true,
    createdAt: true,
    updatedAt: true,
} as const;

const ADMIN_PRODUCT_SELECT = {
    ...PUBLIC_PRODUCT_SELECT,
    costPrice: true,
} as const;

@Injectable()
export class ProductRepository {
    constructor(private readonly prisma: PrismaService) { }

    private buildWhere(query: ProductQueryDto, isActive?: boolean): Prisma.ProductWhereInput {
        const search = query.search?.trim();

        return {
            deletedAt: null,
            ...(isActive !== undefined ? { isActive } : {}),
            ...(query.categoryId ? { categoryId: query.categoryId } : {}),
            ...(query.categorySlug ? { category: { slug: query.categorySlug } } : {}),
            ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
        }
    }

    async findManyPublic(query: ProductQueryDto): Promise<{ items: PublicProductEntity[]; total: number }> {
        const page = query.page ?? 1;
        const limit = query.limit ?? 20;
        const skip = (page - 1) * limit;
        const where = this.buildWhere(query, true);

        const [items, total] = await Promise.all([
            this.prisma.product.findMany({
                where,
                orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
                skip,
                take: limit,
                select: PUBLIC_PRODUCT_SELECT,
            }),
            this.prisma.product.count({ where }),
        ]);

        return { items, total };
    }

    async findManyAdmin(query: AdminProductQueryDto): Promise<{ items: AdminProductEntity[]; total: number }> {
        const page = query.page ?? 1;
        const limit = query.limit ?? 20;
        const skip = (page - 1) * limit;
        const where = this.buildWhere(query, query.isActive);

        const [items, total] = await Promise.all([
            this.prisma.product.findMany({
                where,
                orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
                skip,
                take: limit,
                select: ADMIN_PRODUCT_SELECT,
            }),
            this.prisma.product.count({ where }),
        ]);

        return { items, total };
    }

    findPublicSlug(slug: string): Promise<PublicProductEntity | null> {
        return this.prisma.product.findFirst({
            where: { slug, deletedAt: null, isActive: true },
            select: PUBLIC_PRODUCT_SELECT,
        })
    }

    findPublicById(id: string): Promise<PublicProductEntity | null> {
        return this.prisma.product.findFirst({
            where: { id, deletedAt: null, isActive: true },
            select: PUBLIC_PRODUCT_SELECT,
        })
    }

    findAdminById(id: string): Promise<AdminProductEntity | null> {
        return this.prisma.product.findFirst({
            where: { id, deletedAt: null },
            select: ADMIN_PRODUCT_SELECT,
        })
    }

    findActiveBySlug(slug: string): Promise<AdminProductEntity | null> {
        return this.prisma.product.findFirst({
            where: { slug, deletedAt: null },
            select: ADMIN_PRODUCT_SELECT,
        })
    }

    create(data: { categoryId: string, name: string, slug: string, description?: string, basePrice: number, costPrice: number, isActive?: boolean }): Promise<AdminProductEntity> {
        return this.prisma.product.create({
            data,
            select: ADMIN_PRODUCT_SELECT,
        })
    }

    update(id: string, data: { categoryId?: string, name?: string, slug?: string, description?: string, basePrice?: number, costPrice?: number, isActive?: boolean }): Promise<AdminProductEntity> {
        return this.prisma.product.update({
            where: { id },
            data,
            select: ADMIN_PRODUCT_SELECT,
        })
    }

    softDelete(id: string): Promise<AdminProductEntity> {
        return this.prisma.product.update({
            where: { id },
            data: { deletedAt: new Date(), isActive: false },
            select: ADMIN_PRODUCT_SELECT,
        })
    }
}