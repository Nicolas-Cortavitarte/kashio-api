import { BadRequestException } from "@nestjs/common";

export function slugify(
    text: string,
    maxLength = 100,
    resourceName = 'resource',
): string {
    const slug = text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, maxLength)
        .replace(/-+$/g, '');

    if (!slug) {
        throw new BadRequestException(
            `Cannot generate a valid slug from ${resourceName} name`,
        );
    }

    return slug;
}
