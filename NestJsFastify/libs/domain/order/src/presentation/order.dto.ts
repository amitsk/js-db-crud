import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import { idSchema, orderStatusSchema, paginationSchema } from "@nestjs-fastify-monolith/shared";

export const orderItemInputSchema = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().positive(),
});

export const createOrderSchema = z.object({
  userId: z.number().int().positive(),
  items: z
    .array(orderItemInputSchema)
    .min(1, "Order must have at least one item")
    .refine(
      (items) => new Set(items.map((item) => item.productId)).size === items.length,
      "Duplicate productId values are not allowed in order items",
    ),
  status: orderStatusSchema.default("pending"),
});

export const updateOrderSchema = z.object({
  status: orderStatusSchema,
});

export const listOrdersQuerySchema = paginationSchema.extend({
  userId: idSchema.optional(),
  status: orderStatusSchema.optional(),
});

export class CreateOrderDto extends createZodDto(createOrderSchema) {}
export class UpdateOrderDto extends createZodDto(updateOrderSchema) {}
export class ListOrdersQueryDto extends createZodDto(listOrdersQuerySchema) {}
