import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { asc, eq } from "drizzle-orm";
import createError from "http-errors";
import { products } from "../../db/schema";
import {
  createProductSchema,
  updateProductSchema,
  productIdParamSchema,
  listProductsQuerySchema,
  productResponseSchema,
  productListResponseSchema,
  productMessageResponseSchema,
} from "./product.schema";

export async function productRoutes(fastify: FastifyInstance) {
  const app = fastify.withTypeProvider<ZodTypeProvider>();

  // GET /api/products - List all products
  app.get(
    "/",
    {
      schema: {
        querystring: listProductsQuerySchema,
        response: { 200: productListResponseSchema },
      },
    },
    async (request) => {
      const { limit, offset } = request.query;
      return await fastify.db
        .select()
        .from(products)
        .orderBy(asc(products.id))
        .limit(limit)
        .offset(offset);
    },
  );

  // GET /api/products/:id - Get product by ID
  app.get(
    "/:id",
    {
      schema: {
        params: productIdParamSchema,
        response: { 200: productResponseSchema },
      },
    },
    async (request) => {
      const { id } = request.params;

      const [product] = await fastify.db
        .select()
        .from(products)
        .where(eq(products.id, id))
        .limit(1);
      if (!product) throw createError(404, "Product not found");

      return product;
    },
  );

  // POST /api/products - Create product
  app.post(
    "/",
    {
      schema: {
        body: createProductSchema,
        response: { 201: productResponseSchema },
      },
    },
    async (request, reply) => {
      const body = request.body;

      const [newProduct] = await fastify.db
        .insert(products)
        .values({
          name: body.name,
          description: body.description,
          price: body.price,
          stock: body.stock ?? 0,
        })
        .returning();

      return reply.status(201).send(newProduct);
    },
  );

  // PUT /api/products/:id - Update product
  app.put(
    "/:id",
    {
      schema: {
        params: productIdParamSchema,
        body: updateProductSchema,
        response: { 200: productResponseSchema },
      },
    },
    async (request) => {
      const { id } = request.params;
      const body = request.body;

      const [updated] = await fastify.db
        .update(products)
        .set({ ...body, updatedAt: new Date() })
        .where(eq(products.id, id))
        .returning();

      if (!updated) throw createError(404, "Product not found");
      return updated;
    },
  );

  // DELETE /api/products/:id - Delete product
  app.delete(
    "/:id",
    {
      schema: {
        params: productIdParamSchema,
        response: { 200: productMessageResponseSchema },
      },
    },
    async (request, reply) => {
      const { id } = request.params;

      const [deleted] = await fastify.db
        .delete(products)
        .where(eq(products.id, id))
        .returning({ id: products.id });
      if (!deleted) throw createError(404, "Product not found");

      return reply.send({ message: "Product deleted successfully" });
    },
  );
}
