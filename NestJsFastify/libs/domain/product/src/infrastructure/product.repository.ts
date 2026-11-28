import { Injectable } from "@nestjs/common";
import { asc, count, eq } from "drizzle-orm";
import { DatabaseService } from "@nestjs-fastify-monolith/core";
import { products } from "@nestjs-fastify-monolith/infrastructure/database";
import {
  Product,
  type CreateProductRecord,
  type UpdateProductRecord,
} from "../domain/product.entity";
import type { IProductRepository } from "../domain/product.repository.interface";

@Injectable()
export class ProductRepository implements IProductRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async findAll(limit: number, offset: number): Promise<{ items: Product[]; total: number }> {
    const [rows, totalRows] = await Promise.all([
      this.databaseService.db
        .select()
        .from(products)
        .orderBy(asc(products.id))
        .limit(limit)
        .offset(offset),
      this.databaseService.db.select({ total: count() }).from(products),
    ]);

    return {
      items: rows.map((row) => Product.create(row)),
      total: totalRows.at(0)?.total ?? 0,
    };
  }

  async findById(id: number): Promise<Product | null> {
    const rows = await this.databaseService.db
      .select()
      .from(products)
      .where(eq(products.id, id))
      .limit(1);

    const row = rows.at(0);
    return row ? Product.create(row) : null;
  }

  async create(productData: CreateProductRecord): Promise<Product> {
    const [row] = await this.databaseService.db.insert(products).values(productData).returning();

    return Product.create(row);
  }

  async update(id: number, productData: UpdateProductRecord): Promise<Product | null> {
    const rows = await this.databaseService.db
      .update(products)
      .set({ ...productData, updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning();

    const row = rows.at(0);
    return row ? Product.create(row) : null;
  }

  async delete(id: number): Promise<boolean> {
    const rows = await this.databaseService.db
      .delete(products)
      .where(eq(products.id, id))
      .returning({ id: products.id });

    return rows.length > 0;
  }
}
