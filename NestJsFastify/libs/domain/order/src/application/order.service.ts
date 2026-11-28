import {
  BadRequestException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { centsToPrice, priceToCents, type PaginatedResult } from "@nestjs-fastify-monolith/core";
import type { OrderSummary, OrderWithDetails } from "../domain/order.entity";
import {
  ORDER_REPOSITORY,
  type IOrderRepository,
  type ListOrdersFilters,
} from "../domain/order.repository.interface";

export interface CreateOrderInput {
  userId: number;
  items: Array<{ productId: number; quantity: number }>;
  status?: string;
}

@Injectable()
export class OrderService {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
  ) {}

  async findAll(
    limit: number,
    offset: number,
    filters?: ListOrdersFilters,
  ): Promise<PaginatedResult<OrderSummary>> {
    const { items, total } = await this.orderRepository.findAll(limit, offset, filters);
    return { data: items, total, limit, offset };
  }

  async findById(id: number): Promise<OrderWithDetails> {
    const order = await this.orderRepository.findById(id);
    if (!order) {
      throw new NotFoundException("Order not found");
    }
    return order;
  }

  async create(input: CreateOrderInput): Promise<OrderWithDetails> {
    // Sort by productId to acquire row locks in a deterministic order and avoid deadlocks
    const sortedItems = [...input.items].sort((a, b) => a.productId - b.productId);

    const newOrderId = await this.orderRepository.transaction(async (tx) => {
      const hasUser = await this.orderRepository.userExists(input.userId, tx);
      if (!hasUser) {
        throw new BadRequestException("User not found");
      }

      let totalCents = 0;
      const lineItems: Array<{ productId: number; quantity: number; priceAtPurchase: string }> = [];

      for (const item of sortedItems) {
        const product = await this.orderRepository.getProductByIdForUpdate(item.productId, tx);
        if (!product) {
          throw new BadRequestException(`Product ${item.productId} not found`);
        }
        if (product.stock < item.quantity) {
          throw new BadRequestException(
            `Insufficient stock for ${product.name}. Available: ${product.stock}, Requested: ${item.quantity}`,
          );
        }

        totalCents += priceToCents(product.price) * item.quantity;
        lineItems.push({
          productId: item.productId,
          quantity: item.quantity,
          priceAtPurchase: product.price,
        });
      }

      const newOrder = await this.orderRepository.create(
        {
          userId: input.userId,
          totalAmount: centsToPrice(totalCents),
          status: input.status ?? "pending",
        },
        tx,
      );

      await this.orderRepository.createOrderItems(
        lineItems.map((detail) => ({
          orderId: newOrder.id,
          productId: detail.productId,
          quantity: detail.quantity,
          priceAtPurchase: detail.priceAtPurchase,
        })),
        tx,
      );

      const now = new Date();
      for (const item of sortedItems) {
        await this.orderRepository.decrementProductStock(item.productId, item.quantity, now, tx);
      }

      return newOrder.id;
    });

    // Fetch committed order with relations after the transaction commits
    const created = await this.orderRepository.findById(newOrderId);
    if (!created) {
      throw new InternalServerErrorException("Failed to load created order");
    }
    return created;
  }

  async updateStatus(id: number, status: string): Promise<OrderWithDetails> {
    const updated = await this.orderRepository.updateStatus(id, status);
    if (!updated) {
      throw new NotFoundException("Order not found");
    }

    const order = await this.orderRepository.findById(id);
    if (!order) {
      throw new NotFoundException("Order not found");
    }
    return order;
  }

  async delete(id: number): Promise<{ message: string }> {
    const deleted = await this.orderRepository.delete(id);
    if (!deleted) {
      throw new NotFoundException("Order not found");
    }
    return { message: "Order deleted successfully" };
  }
}
