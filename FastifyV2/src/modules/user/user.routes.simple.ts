import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { asc, eq } from "drizzle-orm";
import createError from "http-errors";
import { users } from "../../db/schema";
import { hashPassword } from "../../shared/utils/password";
import {
  createUserSchema,
  updateUserSchema,
  userIdParamSchema,
  listUsersQuerySchema,
  userResponseSchema,
  userListResponseSchema,
  userMessageResponseSchema,
} from "./user.schema";

const publicUserColumns = {
  id: users.id,
  email: users.email,
  name: users.name,
  role: users.role,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

export async function userRoutes(fastify: FastifyInstance) {
  const app = fastify.withTypeProvider<ZodTypeProvider>();

  // GET /api/users - List all users with pagination
  app.get(
    "/",
    {
      schema: {
        querystring: listUsersQuerySchema,
        response: { 200: userListResponseSchema },
      },
    },
    async (request) => {
      const { limit, offset } = request.query;
      return await fastify.db
        .select(publicUserColumns)
        .from(users)
        .orderBy(asc(users.id))
        .limit(limit)
        .offset(offset);
    },
  );

  // GET /api/users/:id - Get user by ID
  app.get(
    "/:id",
    {
      schema: {
        params: userIdParamSchema,
        response: { 200: userResponseSchema },
      },
    },
    async (request) => {
      const { id } = request.params;

      const [user] = await fastify.db
        .select(publicUserColumns)
        .from(users)
        .where(eq(users.id, id))
        .limit(1);
      if (!user) throw createError(404, "User not found");

      return user;
    },
  );

  // POST /api/users - Create new user
  app.post(
    "/",
    {
      schema: {
        body: createUserSchema,
        response: { 201: userResponseSchema },
      },
    },
    async (request, reply) => {
      const body = request.body;

      // Check if email exists
      const [existing] = await fastify.db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, body.email))
        .limit(1);
      if (existing) throw createError(409, "Email already exists");

      const passwordHash = await hashPassword(body.password);

      const [newUser] = await fastify.db
        .insert(users)
        .values({
          email: body.email,
          passwordHash,
          name: body.name,
          role: body.role || "customer",
        })
        .returning(publicUserColumns);

      return reply.status(201).send(newUser);
    },
  );

  // PUT /api/users/:id - Update user
  app.put(
    "/:id",
    {
      schema: {
        params: userIdParamSchema,
        body: updateUserSchema,
        response: { 200: userResponseSchema },
      },
    },
    async (request) => {
      const { id } = request.params;
      const body = request.body;

      // Check user exists
      const [existing] = await fastify.db
        .select({ id: users.id, email: users.email })
        .from(users)
        .where(eq(users.id, id))
        .limit(1);
      if (!existing) throw createError(404, "User not found");

      // Check email conflict if updating email
      if (body.email && body.email !== existing.email) {
        const [emailExists] = await fastify.db
          .select({ id: users.id })
          .from(users)
          .where(eq(users.email, body.email))
          .limit(1);
        if (emailExists) throw createError(409, "Email already exists");
      }

      const [updated] = await fastify.db
        .update(users)
        .set({ ...body, updatedAt: new Date() })
        .where(eq(users.id, id))
        .returning(publicUserColumns);

      if (!updated) throw createError(404, "User not found");
      return updated;
    },
  );

  // DELETE /api/users/:id - Delete user
  app.delete(
    "/:id",
    {
      schema: {
        params: userIdParamSchema,
        response: { 200: userMessageResponseSchema },
      },
    },
    async (request, reply) => {
      const { id } = request.params;

      const [deleted] = await fastify.db
        .delete(users)
        .where(eq(users.id, id))
        .returning({ id: users.id });
      if (!deleted) throw createError(404, "User not found");

      return reply.send({ message: "User deleted successfully" });
    },
  );
}
