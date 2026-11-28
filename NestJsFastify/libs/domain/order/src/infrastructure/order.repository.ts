import { Injectable } from "@nestjs/common";
import { and, asc, count, eq, sql } from "drizzle-orm";
import { DatabaseService, type DatabaseExecutor } from "@nestjs-fastify-monolith/core";
import {
  orderItems,
  orders,
  products,
  users,
} from "@nestjs-fastify-monolith/infrastructure/database";
import {
  Order,
  type CreateOrderItemRecord,
  type CreateOrderRecord,
  type OrderProductSnapshot,
  type OrderSummary,
  type OrderWithDetails,
} from "../domain/order.entity";
import type { IOrderRepository, ListOrdersFilters } from "../domain/order.repository.interface";

@Injectable()
export class OrderRepository implements IOrderRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  private resolveExecutor(tx?: unknown): DatabaseExecutor {
    return (tx as DatabaseExecutor | undefined) ?? this.databaseService.db;
  }

  async transaction<T>(callback: (tx: unknown) => Promise<T>): Promise<T> {
    return await this.databaseService.transaction(async (tx) => await callback(tx));
  }

  async findAll(
    limit: number,
    offset: number,
    filters?: ListOrdersFilters,
  ): Promise<{ items: OrderSummary[]; total: number }> {
    const conditions = [];
    if (filters?.userId !== undefined) {
      conditions.push(eq(orders.userId, filters.userId));
    }
    if (filters?.status !== undefined) {
      conditions.push(eq(orders.status, filters.status));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const listQuery = this.databaseService.db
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

    const countQuery = this.databaseService.db.select({ total: count() }).from(orders);

    const [rows, totalRows] = await Promise.all([
      (whereClause ? listQuery.where(whereClause) : listQuery)
        .orderBy(asc(orders.id))
        .limit(limit)
        .offset(offset),
      whereClause ? countQuery.where(whereClause) : countQuery,
    ]);

    return {
      items: rows.map((row) => ({
        order: Order.create(row.order),
        user: row.user,
      })),
      total: totalRows.at(0)?.total ?? 0,
    };
  }

  // Demonstrates Drizzle's typed Relational Query API (`db.query.*`)
  async findById(id: number, tx?: unknown): Promise<OrderWithDetails | null> {
    const executor = this.resolveExecutor(tx);
    const result = await executor.query.orders.findFirst({
      where: eq(orders.id, id),
      with: {
        user: {
          columns: {
            id: true,
            email: true,
            name: true,
          },
        },
        orderItems: {
          with: {
            product: {
              columns: {
                id: true,
                name: true,
                price: true,
              },
            },
          },
        },
      },
    });

    if (!result) return null;

    return {
      order: Order.create(result),
      user: result.user ?? null,
      items: result.orderItems.map((item) => ({
        orderId: item.orderId,
        productId: item.productId,
        quantity: item.quantity,
        priceAtPurchase: item.priceAtPurchase,
        product: item.product ?? null,
      })),
    };
  }

  async userExists(userId: number, tx?: unknown): Promise<boolean> {
    const executor = this.resolveExecutor(tx);
    const rows = await executor
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return rows.length > 0;
  }

  // Row-level lock (SELECT ... FOR UPDATE) prevents overselling under concurrency
  async getProductByIdForUpdate(
    productId: number,
    tx?: unknown,
  ): Promise<OrderProductSnapshot | null> {
    const executor = this.resolveExecutor(tx);
    const rows = await executor
      .select({
        id: products.id,
        name: products.name,
        price: products.price,
        stock: products.stock,
      })
      .from(products)
      .where(eq(products.id, productId))
      .for("update")
      .limit(1);

    return rows.at(0) ?? null;
  }

  async create(orderData: CreateOrderRecord, tx?: unknown): Promise<Order> {
    const executor = this.resolveExecutor(tx);
    const [row] = await executor.insert(orders).values(orderData).returning();
    return Order.create(row);
  }

  async createOrderItems(items: CreateOrderItemRecord[], tx?: unknown): Promise<void> {
    if (items.length === 0) return;
    const executor = this.resolveExecutor(tx);
    await executor.insert(orderItems).values(items);
  }

  async decrementProductStock(
    productId: number,
    quantity: number,
    updatedAt: Date,
    tx?: unknown,
  ): Promise<void> {
    const executor = this.resolveExecutor(tx);
    await executor
      .update(products)
      .set({
        stock: sql`${products.stock} - ${quantity}`,
        updatedAt,
      })
      .where(eq(products.id, productId));
  }

  async updateStatus(id: number, status: string): Promise<Order | null> {
    const rows = await this.databaseService.db
      .update(orders)
      .set({ status, updatedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();

    const row = rows.at(0);
    return row ? Order.create(row) : null;
  }

  async delete(id: number): Promise<boolean> {
    const rows = await this.databaseService.db
      .delete(orders)
      .where(eq(orders.id, id))
      .returning({ id: orders.id });

    return rows.length > 0;
  }
}
