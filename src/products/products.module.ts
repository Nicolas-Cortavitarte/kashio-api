import { Module } from "@nestjs/common";
import { CategoryModule } from "../categories/categories.module";
import { ProductController } from "./products.controller";
import { ProductRepository } from "./products.repository";
import { ProductService } from "./products.service";
import { ProductPolicy } from "./policies/product.policy";

@Module({
    imports: [CategoryModule],
    controllers: [ProductController],
    providers: [ProductRepository, ProductService, ProductPolicy],
    exports: [ProductRepository, ProductService],
})
export class ProductModule { }
