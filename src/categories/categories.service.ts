import {
    ConflictException,
    Injectable,
    NotFoundException,
} from "@nestjs/common";
import { CategoryRepository } from "./categories.repository";
import { CreateCategoryDto } from "./dto/create-category.dto";
import { UpdateCategoryDto } from "./dto/update-category.dto";
import { CategoryResponseDto } from "./dto/category-response.dto";
import { slugify } from "../common/utils/slugify.util";

@Injectable()
export class CategoryService {
    constructor(private readonly categoryRepository: CategoryRepository) { }

    async findAll(): Promise<CategoryResponseDto[]> {
        const categories = await this.categoryRepository.findAll();
        return categories.map((category) => CategoryResponseDto.fromEntity(category));
    }

    async create(dto: CreateCategoryDto): Promise<CategoryResponseDto> {
        const name = dto.name.trim();
        const slug = dto.slug ? dto.slug.trim() : slugify(name, 100, 'category');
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
        const slug = dto.slug !== undefined ? dto.slug?.trim() : name ? slugify(name, 100, 'category') : undefined;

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
}