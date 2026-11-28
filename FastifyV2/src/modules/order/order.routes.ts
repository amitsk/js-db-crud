import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { OrderController } from "./order.controller";
import { OrderRepository } from "./order.repository";
import { OrderService } from "./order.service";
import {
  createOrderSchema,
  updateOrderSchema,
  orderIdParamSchema,
  listOrdersQuerySchema,
  orderListResponseSchema,
  orderDetailResponseSchema,
  orderMessageResponseSchema,
} from "./order.schema";

export async function orderRoutes(fastify: FastifyInstance) {
  const app = fastify.withTypeProvider<ZodTypeProvider>();
  const orderRepository = new OrderRepository(fastify.db);
  const orderService = new OrderService(orderRepository);
  const orderController = new OrderController(orderService);

  // GET /api/orders - List all orders with pagination and filters
  app.get(
    "/",
    {
      schema: {
        querystring: listOrdersQuerySchema,
        response: { 200: orderListResponseSchema },
      },
    },
    (request, reply) => orderController.listOrders(request, reply),
  );

  // GET /api/orders/:id - Get order by ID with items
  app.get(
    "/:id",
    {
      schema: {
        params: orderIdParamSchema,
        response: { 200: orderDetailResponseSchema },
      },
    },
    (request, reply) => orderController.getOrder(request, reply),
  );

  // POST /api/orders - Create new order with items (transaction)
  app.post(
    "/",
    {
      schema: {
        body: createOrderSchema,
        response: { 201: orderDetailResponseSchema },
      },
    },
    (request, reply) => orderController.createOrder(request, reply),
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
    (request, reply) => orderController.updateOrder(request, reply),
  );

  // DELETE /api/orders/:id - Delete order (cascade deletes items)
  app.delete(
    "/:id",
    {
      schema: {
        params: orderIdParamSchema,
        response: { 200: orderMessageResponseSchema },
      },
    },
    (request, reply) => orderController.deleteOrder(request, reply),
  );
}
