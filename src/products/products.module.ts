import { Module } from "@nestjs/common";
import { CategoryModule } from "../categories/categories.module";
import { ProductController } from "./products.controller";
import { ProductRepository } from "./products.repository";
import { ProductService } from "./products.service";
import { ProductPolicy } from "./policies/product.policy";
import { ProductImageController } from "./product-images.controller";
import { ProductImageRepository } from "./product-images.repository";
import { ProductImageService } from "./product-images.service";
import { ProductVariantController } from "./product-variants.controller";
import { ProductVariantRepository } from "./product-variants.repository";
import { ProductVariantService } from "./product-variants.service";

@Module({
    imports: [CategoryModule],
    controllers: [
        ProductController,
        ProductImageController,
        ProductVariantController,
    ],
    providers: [
        ProductRepository,
        ProductService,
        ProductPolicy,
        ProductImageRepository,
        ProductImageService,
        ProductVariantRepository,
        ProductVariantService,
    ],
    exports: [
        ProductRepository,
        ProductService,
        ProductVariantRepository,
    ],
})
export class ProductModule { }
