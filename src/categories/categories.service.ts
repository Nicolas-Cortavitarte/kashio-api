import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import { CategoryRepository } from "./categories.repository";
import { CreateCategoryDto } from "./dto/create-category.dto";
import { UpdateCategoryDto } from "./dto/update-category.dto";
import { CategoryResponseDto } from "./dto/category-response.dto";

@Injectable()
export class CategoryService {
    constructor(private readonly categoryRepository: CategoryRepository) { }

    async findAll(): Promise<CategoryResponseDto[]> {
        const categories = await this.categoryRepository.findAll();
        return categories.map((category) => CategoryResponseDto.fromEntity(category));
    }

    async create(dto: CreateCategoryDto): Promise<CategoryResponseDto> {
        const name = dto.name.trim();
        const slug = dto.slug ? dto.slug.trim() : this.slugify(name);
        const existingCategory = await this.categoryRepository.findBySlug(slug);

        if (existingCategory) {
            throw new ConflictException('Category is already registered');
        }

        const createdCategory = await this.categoryRepository.create({
            name,
            slug,
        });

        return CategoryResponseDto.fromEntity(createdCategory);
    }

    async update(id: string, dto: UpdateCategoryDto): Promise<CategoryResponseDto> {
        const existingCategory = await this.categoryRepository.findById(id);

        if (!existingCategory) {
            throw new NotFoundException('Category not found');
        }

        const name = dto.name?.trim();
        const slug = dto.slug !== undefined ? dto.slug?.trim() : name ? this.slugify(name) : undefined;

        if (slug && slug !== existingCategory.slug) {
            const categoryWithSlug = await this.categoryRepository.findBySlug(slug);
            if (categoryWithSlug) {
                throw new ConflictException('Category is already registered');
            }
        }

        const updatedCategory = await this.categoryRepository.update(
            id,
            { name, slug },
        );

        return CategoryResponseDto.fromEntity(updatedCategory);
    }

    async delete(id: string): Promise<CategoryResponseDto> {
        const existingCategory = await this.categoryRepository.findById(id);

        if (!existingCategory) {
            throw new NotFoundException('Category not found');
        }

        const existingProducts = await this.categoryRepository.hasProducts(id);

        if (existingProducts) {
            throw new ConflictException('Category has products');
        }

        const deletedCategory = await this.categoryRepository.delete(id);

        return CategoryResponseDto.fromEntity(deletedCategory);
    }

    private slugify(text: string): string {
        const slug = text
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 100)
            .replace(/-+$/g, '');

        if (!slug) {
            throw new BadRequestException('Cannot generate a valid slug from category name');
        }

        return slug;
    }
}