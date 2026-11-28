import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { PaginatedResult } from "@nestjs-fastify-monolith/core";
import type { CreateProductRecord, Product, UpdateProductRecord } from "../domain/product.entity";
import {
  PRODUCT_REPOSITORY,
  type IProductRepository,
} from "../domain/product.repository.interface";

@Injectable()
export class ProductService {
  constructor(
    @Inject(PRODUCT_REPOSITORY)
    private readonly productRepository: IProductRepository,
  ) {}

  async findAll(limit: number, offset: number): Promise<PaginatedResult<Product>> {
    const { items, total } = await this.productRepository.findAll(limit, offset);
    return { data: items, total, limit, offset };
  }

  async findById(id: number): Promise<Product> {
    const product = await this.productRepository.findById(id);
    if (!product) {
      throw new NotFoundException("Product not found");
    }
    return product;
  }

  async create(input: CreateProductRecord): Promise<Product> {
    return await this.productRepository.create(input);
  }

  async update(id: number, input: UpdateProductRecord): Promise<Product> {
    const updated = await this.productRepository.update(id, input);
    if (!updated) {
      throw new NotFoundException("Product not found");
    }
    return updated;
  }

  async delete(id: number): Promise<{ message: string }> {
    const deleted = await this.productRepository.delete(id);
    if (!deleted) {
      throw new NotFoundException("Product not found");
    }
    return { message: "Product deleted successfully" };
  }
}
