import { Injectable } from "@nestjs/common";
import type { Category } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

const SAFE_CATEGORY_SELECT = {
    id: true,
    name: true,
    slug: true,
    createdAt: true,
    updatedAt: true,
} as const;

@Injectable()
export class CategoryRepository {
    constructor(private readonly prisma: PrismaService) { }

    findAll(): Promise<Category[]> {
        return this.prisma.category.findMany({
            orderBy: { name: 'asc' },
            select: SAFE_CATEGORY_SELECT,
        }
        );
    }

    findById(id: string): Promise<Category | null> {
        return this.prisma.category.findUnique({
            where: { id },
            select: SAFE_CATEGORY_SELECT,
        });
    }

    findBySlug(slug: string): Promise<Category | null> {
        return this.prisma.category.findUnique({
            where: { slug },
            select: SAFE_CATEGORY_SELECT,
        })
    }

    create(data: { name: string, slug: string }): Promise<Category> {
        return this.prisma.category.create({
            data,
            select: SAFE_CATEGORY_SELECT,
        })
    }

    update(id: string, data: { name?: string; slug?: string }): Promise<Category> {
        return this.prisma.category.update({
            where: { id },
            data: data,
            select: SAFE_CATEGORY_SELECT,
        });
    }

    delete(id: string) {
        return this.prisma.category.delete({
            where: { id },
            select: SAFE_CATEGORY_SELECT,
        })
    }

    async hasProducts(categoryId: string): Promise<boolean> {
        const count = await this.prisma.product.count({ where: { categoryId } });
        return count > 0;
    }
}