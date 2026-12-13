import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { Category } from '@prisma/client';
import type { CategoryRepository } from './categories.repository';
import { CategoryService } from './categories.service';

describe('CategoryService', () => {
  let service: CategoryService;
  let repository: {
    findAll: jest.Mock;
    findById: jest.Mock;
    findBySlug: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    hasProducts: jest.Mock;
  };

  const sampleCategory: Category = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'Zapatillas Urbanas',
    slug: 'zapatillas-urbanas',
    createdAt: new Date('2026-12-10T00:00:00.000Z'),
    updatedAt: new Date('2026-12-10T00:00:00.000Z'),
  };

  beforeEach(() => {
    repository = {
      findAll: jest.fn(),
      findById: jest.fn(),
      findBySlug: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      hasProducts: jest.fn(),
    };

    service = new CategoryService(repository as unknown as CategoryRepository);
  });

  it('lists all categories mapped to DTOs', async () => {
    repository.findAll.mockResolvedValue([sampleCategory]);

    const result = await service.findAll();

    expect(repository.findAll).toHaveBeenCalledTimes(1);
    expect(result).toEqual([sampleCategory]);
  });

  it('creates a category generating a normalized slug from name when slug is omitted', async () => {
    repository.findBySlug.mockResolvedValue(null);
    repository.create.mockImplementation(
      async (data: { name: string; slug: string }) => ({
        ...sampleCategory,
        name: data.name,
        slug: data.slug,
      }),
    );

    const result = await service.create({
      name: '  Zapatillas Running Perú  ',
    });

    expect(repository.findBySlug).toHaveBeenCalledWith(
      'zapatillas-running-peru',
    );
    expect(repository.create).toHaveBeenCalledWith({
      name: 'Zapatillas Running Perú',
      slug: 'zapatillas-running-peru',
    });
    expect(result.slug).toBe('zapatillas-running-peru');
  });

  it('creates a category using explicit slug when provided', async () => {
    repository.findBySlug.mockResolvedValue(null);
    repository.create.mockImplementation(
      async (data: { name: string; slug: string }) => ({
        ...sampleCategory,
        name: data.name,
        slug: data.slug,
      }),
    );

    const result = await service.create({
      name: 'Polos Oversize',
      slug: 'polos-street',
    });

    expect(repository.findBySlug).toHaveBeenCalledWith('polos-street');
    expect(result.slug).toBe('polos-street');
  });

  it('throws BadRequestException when name cannot generate a valid slug', async () => {
    await expect(service.create({ name: '!!!' })).rejects.toThrow(
      BadRequestException,
    );
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('throws ConflictException when creating a duplicate slug', async () => {
    repository.findBySlug.mockResolvedValue(sampleCategory);

    await expect(
      service.create({ name: 'Zapatillas Urbanas' }),
    ).rejects.toThrow(ConflictException);
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when updating a non-existent category', async () => {
    repository.findById.mockResolvedValue(null);

    await expect(
      service.update(sampleCategory.id, { name: 'Nuevo Nombre' }),
    ).rejects.toThrow(NotFoundException);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('regenerates slug on update when name changes without explicit slug', async () => {
    repository.findById.mockResolvedValue(sampleCategory);
    repository.findBySlug.mockResolvedValue(null);
    repository.update.mockImplementation(
      async (_id: string, data: { name?: string; slug?: string }) => ({
        ...sampleCategory,
        name: data.name ?? sampleCategory.name,
        slug: data.slug ?? sampleCategory.slug,
      }),
    );

    const result = await service.update(sampleCategory.id, {
      name: 'Zapatillas Running',
    });

    expect(repository.findBySlug).toHaveBeenCalledWith('zapatillas-running');
    expect(repository.update).toHaveBeenCalledWith(sampleCategory.id, {
      name: 'Zapatillas Running',
      slug: 'zapatillas-running',
    });
    expect(result.slug).toBe('zapatillas-running');
  });

  it('throws ConflictException on update when new slug belongs to another category', async () => {
    repository.findById.mockResolvedValue(sampleCategory);
    repository.findBySlug.mockResolvedValue({
      ...sampleCategory,
      id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      slug: 'polos',
    });

    await expect(
      service.update(sampleCategory.id, { slug: 'polos' }),
    ).rejects.toThrow(ConflictException);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when deleting a non-existent category', async () => {
    repository.findById.mockResolvedValue(null);

    await expect(service.delete(sampleCategory.id)).rejects.toThrow(
      NotFoundException,
    );
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('throws ConflictException when deleting a category that has products', async () => {
    repository.findById.mockResolvedValue(sampleCategory);
    repository.hasProducts.mockResolvedValue(true);

    await expect(service.delete(sampleCategory.id)).rejects.toThrow(
      ConflictException,
    );
    expect(repository.delete).not.toHaveBeenCalled();
  });

  it('deletes category when it exists and has no products', async () => {
    repository.findById.mockResolvedValue(sampleCategory);
    repository.hasProducts.mockResolvedValue(false);
    repository.delete.mockResolvedValue(sampleCategory);

    const result = await service.delete(sampleCategory.id);

    expect(repository.delete).toHaveBeenCalledWith(sampleCategory.id);
    expect(result).toEqual(sampleCategory);
  });
});
