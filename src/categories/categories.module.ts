import { Module } from "@nestjs/common";
import { CategoryController } from "./categories.controller";
import { CategoryRepository } from "./categories.repository";
import { CategoryService } from "./categories.service";
import { CategoryPolicy } from "./policies/category.policy";

@Module({
    controllers: [CategoryController],
    providers: [CategoryRepository, CategoryService, CategoryPolicy],
    exports: [CategoryRepository, CategoryService]
})
export class CategoryModule { }