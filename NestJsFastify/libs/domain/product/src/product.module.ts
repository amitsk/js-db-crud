import { Module } from "@nestjs/common";
import { ProductService } from "./application/product.service";
import { PRODUCT_REPOSITORY } from "./domain/product.repository.interface";
import { ProductRepository } from "./infrastructure/product.repository";
import { ProductController } from "./presentation/product.controller";

@Module({
  controllers: [ProductController],
  providers: [
    ProductService,
    {
      provide: PRODUCT_REPOSITORY,
      useClass: ProductRepository,
    },
  ],
  exports: [ProductService, PRODUCT_REPOSITORY],
})
export class ProductModule {}
