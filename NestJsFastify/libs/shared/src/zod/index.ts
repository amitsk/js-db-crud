import { createZodDto } from "nestjs-zod";
import { z } from "zod";

export const idSchema = z.coerce.number().int().positive();

export const orderStatusSchema = z.enum(["pending", "paid", "shipped", "delivered", "cancelled"]);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(10),
  offset: z.coerce.number().int().min(0).default(0),
});

export class PaginationQueryDto extends createZodDto(paginationSchema) {}

export const baseEntitySchema = z.object({
  id: idSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
});
