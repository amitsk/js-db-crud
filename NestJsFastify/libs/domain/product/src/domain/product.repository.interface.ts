import type { CreateProductRecord, Product, UpdateProductRecord } from "./product.entity";

export const PRODUCT_REPOSITORY = Symbol("PRODUCT_REPOSITORY");

export interface IProductRepository {
  findAll(limit: number, offset: number): Promise<{ items: Product[]; total: number }>;
  findById(id: number): Promise<Product | null>;
  create(product: CreateProductRecord): Promise<Product>;
  update(id: number, product: UpdateProductRecord): Promise<Product | null>;
  delete(id: number): Promise<boolean>;
}
