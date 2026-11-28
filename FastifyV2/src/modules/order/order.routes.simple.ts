import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { and, asc, eq, sql } from "drizzle-orm";
import createError from "http-errors";
import { orders, orderItems, products, users } from "../../db/schema";
import { centsToPrice, priceToCents } from "../../shared/utils/money";
import {
  createOrderSchema,
  updateOrderSchema,
  orderIdParamSchema,
  listOrdersQuerySchema,
  orderListResponseSchema,
  orderDetailResponseSchema,
  orderMessageResponseSchema,
} from "./order.schema";

type ProductDetail = {
  productId: number;
  quantity: number;
  priceAtPurchase: string;
};

export async function orderRoutes(fastify: FastifyInstance) {
  const app = fastify.withTypeProvider<ZodTypeProvider>();

  // GET /api/orders - List all orders
  app.get(
    "/",
    {
      schema: {
        querystring: listOrdersQuerySchema,
        response: { 200: orderListResponseSchema },
      },
    },
    async (request) => {
      const { limit, offset, userId, status } = request.query;

      const conditions = [];
      if (userId !== undefined) conditions.push(eq(orders.userId, userId));
      if (status !== undefined) conditions.push(eq(orders.status, status));

      const baseQuery = fastify.db
        .select({
          order: orders,
          user: { id: users.id, email: users.email, name: users.name },
        })
        .from(orders)
        .leftJoin(users, eq(orders.userId, users.id));

      const filteredQuery = conditions.length > 0 ? baseQuery.where(and(...conditions)) : baseQuery;

      return await filteredQuery.orderBy(asc(orders.id)).limit(limit).offset(offset);
    },
  );

  // GET /api/orders/:id - Get order with items
  app.get(
    "/:id",
    {
      schema: {
        params: orderIdParamSchema,
        response: { 200: orderDetailResponseSchema },
      },
    },
    async (request) => {
      const { id } = request.params;

      // Get order with user
      const [orderData] = await fastify.db
        .select({
          order: orders,
          user: { id: users.id, email: users.email, name: users.name },
        })
        .from(orders)
        .leftJoin(users, eq(orders.userId, users.id))
        .where(eq(orders.id, id))
        .limit(1);

      if (!orderData) throw createError(404, "Order not found");

      // Get order items with products
      const items = await fastify.db
        .select({
          orderItem: orderItems,
          product: products,
        })
        .from(orderItems)
        .leftJoin(products, eq(orderItems.productId, products.id))
        .where(eq(orderItems.orderId, id));

      return { ...orderData, items };
    },
  );

  // POST /api/orders - Create order with items (atomic transaction with row locking)
  app.post(
    "/",
    {
      schema: {
        body: createOrderSchema,
        response: { 201: orderDetailResponseSchema },
      },
    },
    async (request, reply) => {
      const body = request.body;

      // Sort by productId to acquire row locks in a consistent order and prevent deadlocks
      const sortedItems = [...body.items].sort((a, b) => a.productId - b.productId);

      const newOrderId = await fastify.db.transaction(async (tx) => {
        // Validate user exists inside transaction
        const [user] = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.id, body.userId))
          .limit(1);
        if (!user) throw createError(400, "User not found");

        // Lock products FOR UPDATE, verify stock, and calculate total in exact cents
        let totalCents = 0;
        const productDetails: ProductDetail[] = [];

        for (const item of sortedItems) {
          const [product] = await tx
            .select()
            .from(products)
            .where(eq(products.id, item.productId))
            .for("update")
            .limit(1);

          if (!product) throw createError(400, `Product ${item.productId} not found`);
          if (product.stock < item.quantity) {
            throw createError(400, `Insufficient stock for ${product.name}`);
          }

          totalCents += priceToCents(product.price) * item.quantity;
          productDetails.push({
            productId: item.productId,
            quantity: item.quantity,
            priceAtPurchase: product.price,
          });
        }

        // Create order
        const [newOrder] = await tx
          .insert(orders)
          .values({
            userId: body.userId,
            totalAmount: centsToPrice(totalCents),
            status: body.status || "pending",
          })
          .returning();

        // Create order items
        const orderItemsData = productDetails.map((detail) => ({
          orderId: newOrder.id,
          productId: detail.productId,
          quantity: detail.quantity,
          priceAtPurchase: detail.priceAtPurchase,
        }));
        await tx.insert(orderItems).values(orderItemsData);

        // Decrement product stock and bump updatedAt
        const now = new Date();
        for (const item of sortedItems) {
          await tx
            .update(products)
            .set({
              stock: sql`${products.stock} - ${item.quantity}`,
              updatedAt: now,
            })
            .where(eq(products.id, item.productId));
        }

        return newOrder.id;
      });

      // Fetch complete order with items after commit
      const [orderData] = await fastify.db
        .select({
          order: orders,
          user: { id: users.id, email: users.email, name: users.name },
        })
        .from(orders)
        .leftJoin(users, eq(orders.userId, users.id))
        .where(eq(orders.id, newOrderId))
        .limit(1);

      const items = await fastify.db
        .select({ orderItem: orderItems, product: products })
        .from(orderItems)
        .leftJoin(products, eq(orderItems.productId, products.id))
        .where(eq(orderItems.orderId, newOrderId));

      return reply.status(201).send({ ...orderData, items });
    },
  );

  // PUT /api/orders/:id - Update order status
  app.put(
    "/:id",
    {
      schema: {
        params: orderIdParamSchema,
        body: updateOrderSchema,
        response: { 200: orderDetailResponseSchema },
      },
    },
    async (request) => {
      const { id } = request.params;
      const body = request.body;

      const [updated] = await fastify.db
        .update(orders)
        .set({ ...body, updatedAt: new Date() })
        .where(eq(orders.id, id))
        .returning({ id: orders.id });

      if (!updated) throw createError(404, "Order not found");

      // Fetch complete order
      const [orderData] = await fastify.db
        .select({
          order: orders,
          user: { id: users.id, email: users.email, name: users.name },
        })
        .from(orders)
        .leftJoin(users, eq(orders.userId, users.id))
        .where(eq(orders.id, id))
        .limit(1);

      const items = await fastify.db
        .select({ orderItem: orderItems, product: products })
        .from(orderItems)
        .leftJoin(products, eq(orderItems.productId, products.id))
        .where(eq(orderItems.orderId, id));

      return { ...orderData, items };
    },
  );

  // DELETE /api/orders/:id - Delete order
  app.delete(
    "/:id",
    {
      schema: {
        params: orderIdParamSchema,
        response: { 200: orderMessageResponseSchema },
      },
    },
    async (request, reply) => {
      const { id } = request.params;

      const [deleted] = await fastify.db
        .delete(orders)
        .where(eq(orders.id, id))
        .returning({ id: orders.id });
      if (!deleted) throw createError(404, "Order not found");

      return reply.send({ message: "Order deleted successfully" });
    },
  );
}
