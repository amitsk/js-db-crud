import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import { idSchema } from "@nestjs-fastify-monolith/shared";

const priceSchema = z.string().regex(/^\d+(\.\d{1,2})?$/, "Invalid price format");

export const createProductSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  price: priceSchema,
  stock: z.number().int().min(0).default(0),
});

export const updateProductSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  price: priceSchema.optional(),
  stock: z.number().int().min(0).optional(),
});

export const productResponseSchema = z.object({
  id: idSchema,
  name: z.string(),
  description: z.string().nullable(),
  price: z.string(),
  stock: z.number(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const productsListResponseSchema = z.object({
  data: z.array(productResponseSchema),
  total: z.number(),
  limit: z.number(),
  offset: z.number(),
});

export class CreateProductDto extends createZodDto(createProductSchema) {}
export class UpdateProductDto extends createZodDto(updateProductSchema) {}
export class ProductResponseDto extends createZodDto(productResponseSchema) {}
export class ProductsListResponseDto extends createZodDto(productsListResponseSchema) {}
