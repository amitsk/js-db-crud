import { asc, eq } from "drizzle-orm";
import type { Database } from "../../db/index";
import { products, type NewProduct } from "../../db/schema/index";

export class ProductRepository {
  constructor(private db: Database) {}

  async findAll(limit: number, offset: number) {
    return await this.db
      .select()
      .from(products)
      .orderBy(asc(products.id))
      .limit(limit)
      .offset(offset);
  }

  async findById(id: number) {
    const result = await this.db.select().from(products).where(eq(products.id, id)).limit(1);
    return result.at(0) ?? null;
  }

  async create(data: NewProduct) {
    const result = await this.db.insert(products).values(data).returning();
    return result[0];
  }

  async update(id: number, data: Partial<NewProduct>) {
    const result = await this.db
      .update(products)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning();
    return result.at(0) ?? null;
  }

  async delete(id: number) {
    const result = await this.db
      .delete(products)
      .where(eq(products.id, id))
      .returning({ id: products.id });
    return result.at(0) ?? null;
  }
}
