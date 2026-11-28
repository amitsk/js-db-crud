import { z } from "zod";

const timestampSchema = z.union([z.date(), z.string()]);

export const createUserSchema = z.object({
  email: z.email(),
  password: z.string().min(8),
  name: z.string().min(1).max(255),
  role: z.enum(["customer", "admin"]).optional().default("customer"),
});

export const updateUserSchema = z.object({
  email: z.email().optional(),
  name: z.string().min(1).max(255).optional(),
  role: z.enum(["customer", "admin"]).optional(),
});

export const userIdParamSchema = z.object({
  id: z.string().transform(Number).pipe(z.number().int().positive()),
});

export const listUsersQuerySchema = z.object({
  limit: z
    .string()
    .transform(Number)
    .pipe(z.number().int().positive().max(100))
    .optional()
    .default(10),
  offset: z.string().transform(Number).pipe(z.number().int().nonnegative()).optional().default(0),
});

export const userResponseSchema = z.object({
  id: z.number(),
  email: z.string(),
  name: z.string(),
  role: z.string(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const userListResponseSchema = z.array(userResponseSchema);

export const userMessageResponseSchema = z.object({
  message: z.string(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UserIdParam = z.infer<typeof userIdParamSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type PublicUser = z.infer<typeof userResponseSchema>;
