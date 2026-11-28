import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { ProductController } from "./product.controller";
import { ProductRepository } from "./product.repository";
import { ProductService } from "./product.service";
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
  const productRepository = new ProductRepository(fastify.db);
  const productService = new ProductService(productRepository);
  const productController = new ProductController(productService);

  // GET /api/products - List all products with pagination
  app.get(
    "/",
    {
      schema: {
        querystring: listProductsQuerySchema,
        response: { 200: productListResponseSchema },
      },
    },
    (request, reply) => productController.listProducts(request, reply),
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
    (request, reply) => productController.getProduct(request, reply),
  );

  // POST /api/products - Create new product
  app.post(
    "/",
    {
      schema: {
        body: createProductSchema,
        response: { 201: productResponseSchema },
      },
    },
    (request, reply) => productController.createProduct(request, reply),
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
    (request, reply) => productController.updateProduct(request, reply),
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
    (request, reply) => productController.deleteProduct(request, reply),
  );
}
