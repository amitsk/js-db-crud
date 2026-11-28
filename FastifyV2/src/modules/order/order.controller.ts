import type { FastifyReply, FastifyRequest } from "fastify";
import type { OrderService } from "./order.service";
import type {
  CreateOrderInput,
  UpdateOrderInput,
  OrderIdParam,
  ListOrdersQuery,
} from "./order.schema";

export class OrderController {
  constructor(private service: OrderService) {}

  async listOrders(request: FastifyRequest<{ Querystring: ListOrdersQuery }>, reply: FastifyReply) {
    const { limit, offset, userId, status } = request.query;
    const orders = await this.service.listOrders(limit, offset, {
      userId,
      status,
    });
    return reply.send(orders);
  }

  async getOrder(request: FastifyRequest<{ Params: OrderIdParam }>, reply: FastifyReply) {
    const { id } = request.params;
    const order = await this.service.getOrderById(id);
    return reply.send(order);
  }

  async createOrder(request: FastifyRequest<{ Body: CreateOrderInput }>, reply: FastifyReply) {
    const order = await this.service.createOrder(request.body);
    return reply.status(201).send(order);
  }

  async updateOrder(
    request: FastifyRequest<{ Params: OrderIdParam; Body: UpdateOrderInput }>,
    reply: FastifyReply,
  ) {
    const { id } = request.params;
    const order = await this.service.updateOrder(id, request.body);
    return reply.send(order);
  }

  async deleteOrder(request: FastifyRequest<{ Params: OrderIdParam }>, reply: FastifyReply) {
    const { id } = request.params;
    const result = await this.service.deleteOrder(id);
    return reply.status(200).send(result);
  }
}
