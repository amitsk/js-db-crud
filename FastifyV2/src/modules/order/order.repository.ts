import { and, asc, eq, sql } from "drizzle-orm";
import type { Database, DatabaseExecutor } from "../../db/index";
import {
  orders,
  orderItems,
  products,
  users,
  type NewOrder,
  type NewOrderItem,
} from "../../db/schema/index";

export class OrderRepository {
  constructor(private db: Database) {}

  async transaction<T>(callback: (tx: DatabaseExecutor) => Promise<T>): Promise<T> {
    return await this.db.transaction(async (tx) => {
      return await callback(tx);
    });
  }

  async findAll(limit: number, offset: number, filters?: { userId?: number; status?: string }) {
    const conditions = [];
    if (filters?.userId !== undefined) {
      conditions.push(eq(orders.userId, filters.userId));
    }
    if (filters?.status !== undefined) {
      conditions.push(eq(orders.status, filters.status));
    }

    const baseQuery = this.db
      .select({
        order: orders,
        user: {
          id: users.id,
          email: users.email,
          name: users.name,
        },
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id));

    const filteredQuery = conditions.length > 0 ? baseQuery.where(and(...conditions)) : baseQuery;

    return await filteredQuery.orderBy(asc(orders.id)).limit(limit).offset(offset);
  }

  async findById(id: number, executor: DatabaseExecutor = this.db) {
    const result = await executor
      .select({
        order: orders,
        user: {
          id: users.id,
          email: users.email,
          name: users.name,
        },
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .where(eq(orders.id, id))
      .limit(1);

    if (!result[0]) return null;

    // Fetch order items
    const items = await executor
      .select({
        orderItem: orderItems,
        product: products,
      })
      .from(orderItems)
      .leftJoin(products, eq(orderItems.productId, products.id))
      .where(eq(orderItems.orderId, id));

    return {
      ...result[0],
      items,
    };
  }

  async create(orderData: NewOrder, executor: DatabaseExecutor = this.db) {
    const result = await executor.insert(orders).values(orderData).returning();
    return result[0];
  }

  async createOrderItems(items: NewOrderItem[], executor: DatabaseExecutor = this.db) {
    if (items.length === 0) return [];
    return await executor.insert(orderItems).values(items).returning();
  }

  async update(id: number, data: Partial<NewOrder>, executor: DatabaseExecutor = this.db) {
    const result = await executor
      .update(orders)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();
    return result.at(0) ?? null;
  }

  async delete(id: number) {
    // Order items will be cascade deleted due to FK constraint
    const result = await this.db
      .delete(orders)
      .where(eq(orders.id, id))
      .returning({ id: orders.id });
    return result.at(0) ?? null;
  }

  async getProductByIdForUpdate(id: number, executor: DatabaseExecutor = this.db) {
    const result = await executor
      .select()
      .from(products)
      .where(eq(products.id, id))
      .for("update")
      .limit(1);
    return result.at(0) ?? null;
  }

  async decrementProductStock(
    id: number,
    quantity: number,
    updatedAt: Date,
    executor: DatabaseExecutor = this.db,
  ) {
    await executor
      .update(products)
      .set({
        stock: sql`${products.stock} - ${quantity}`,
        updatedAt,
      })
      .where(eq(products.id, id));
  }

  async getUserById(id: number, executor: DatabaseExecutor = this.db) {
    const result = await executor
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return result.at(0) ?? null;
  }
}
