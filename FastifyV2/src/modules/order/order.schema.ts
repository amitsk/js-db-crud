import { z } from "zod";
import { productResponseSchema } from "../product/product.schema";

const timestampSchema = z.union([z.date(), z.string()]);
const orderStatusSchema = z.enum(["pending", "paid", "shipped", "delivered", "cancelled"]);

export const orderItemSchema = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().positive(),
});

export const createOrderSchema = z.object({
  userId: z.number().int().positive(),
  items: z
    .array(orderItemSchema)
    .min(1, "Order must have at least one item")
    .refine(
      (items) => new Set(items.map((item) => item.productId)).size === items.length,
      "Duplicate productId values are not allowed in order items",
    ),
  status: orderStatusSchema.optional().default("pending"),
});

export const updateOrderSchema = z.object({
  status: orderStatusSchema.optional(),
});

export const orderIdParamSchema = z.object({
  id: z.string().transform(Number).pipe(z.number().int().positive()),
});

export const listOrdersQuerySchema = z.object({
  limit: z
    .string()
    .transform(Number)
    .pipe(z.number().int().positive().max(100))
    .optional()
    .default(10),
  offset: z.string().transform(Number).pipe(z.number().int().nonnegative()).optional().default(0),
  userId: z.string().transform(Number).pipe(z.number().int().positive()).optional(),
  status: orderStatusSchema.optional(),
});

export const orderSummaryResponseSchema = z.object({
  order: z.object({
    id: z.number(),
    userId: z.number(),
    totalAmount: z.string(),
    status: z.string(),
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  }),
  user: z
    .object({
      id: z.number(),
      email: z.string(),
      name: z.string(),
    })
    .nullable(),
});

export const orderListResponseSchema = z.array(orderSummaryResponseSchema);

export const orderDetailResponseSchema = orderSummaryResponseSchema.extend({
  items: z.array(
    z.object({
      orderItem: z.object({
        orderId: z.number(),
        productId: z.number(),
        quantity: z.number(),
        priceAtPurchase: z.string(),
      }),
      product: productResponseSchema.nullable(),
    }),
  ),
});

export const orderMessageResponseSchema = z.object({
  message: z.string(),
});

export type OrderItemInput = z.infer<typeof orderItemSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;
export type OrderIdParam = z.infer<typeof orderIdParamSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
