import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { UserController } from "./user.controller";
import { UserRepository } from "./user.repository";
import { UserService } from "./user.service";
import {
  createUserSchema,
  updateUserSchema,
  userIdParamSchema,
  listUsersQuerySchema,
  userResponseSchema,
  userListResponseSchema,
  userMessageResponseSchema,
} from "./user.schema";

export async function userRoutes(fastify: FastifyInstance) {
  const app = fastify.withTypeProvider<ZodTypeProvider>();
  const userRepository = new UserRepository(fastify.db);
  const userService = new UserService(userRepository);
  const userController = new UserController(userService);

  // GET /api/users - List all users with pagination
  app.get(
    "/",
    {
      schema: {
        querystring: listUsersQuerySchema,
        response: { 200: userListResponseSchema },
      },
    },
    (request, reply) => userController.listUsers(request, reply),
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
    (request, reply) => userController.getUser(request, reply),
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
    (request, reply) => userController.createUser(request, reply),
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
    (request, reply) => userController.updateUser(request, reply),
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
    (request, reply) => userController.deleteUser(request, reply),
  );
}
