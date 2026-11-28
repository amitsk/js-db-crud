import createError from "http-errors";
import { centsToPrice, priceToCents } from "../../shared/utils/money";
import type { OrderRepository } from "./order.repository";
import type { CreateOrderInput, UpdateOrderInput } from "./order.schema";

type ProductDetail = {
  productId: number;
  quantity: number;
  priceAtPurchase: string;
};

export class OrderService {
  constructor(private repository: OrderRepository) {}

  async listOrders(limit: number, offset: number, filters?: { userId?: number; status?: string }) {
    return await this.repository.findAll(limit, offset, filters);
  }

  async getOrderById(id: number) {
    const order = await this.repository.findById(id);
    if (!order) {
      throw createError(404, "Order not found");
    }
    return order;
  }

  async createOrder(input: CreateOrderInput) {
    // Sort by productId to acquire row locks in a consistent order and prevent deadlocks
    const sortedItems = [...input.items].sort((a, b) => a.productId - b.productId);

    const newOrderId = await this.repository.transaction(async (tx) => {
      // Validate user exists inside transaction
      const user = await this.repository.getUserById(input.userId, tx);
      if (!user) {
        throw createError(400, "User not found");
      }

      // Lock products FOR UPDATE, verify stock, and calculate total in exact cents
      let totalCents = 0;
      const productDetails: ProductDetail[] = [];

      for (const item of sortedItems) {
        const product = await this.repository.getProductByIdForUpdate(item.productId, tx);
        if (!product) {
          throw createError(400, `Product with ID ${item.productId} not found`);
        }
        if (product.stock < item.quantity) {
          throw createError(
            400,
            `Insufficient stock for product ${product.name}. Available: ${product.stock}, Requested: ${item.quantity}`,
          );
        }

        totalCents += priceToCents(product.price) * item.quantity;
        productDetails.push({
          productId: item.productId,
          quantity: item.quantity,
          priceAtPurchase: product.price,
        });
      }

      // Create the order
      const newOrder = await this.repository.create(
        {
          userId: input.userId,
          totalAmount: centsToPrice(totalCents),
          status: input.status || "pending",
        },
        tx,
      );

      // Create order items
      const orderItemsData = productDetails.map((detail) => ({
        orderId: newOrder.id,
        productId: detail.productId,
        quantity: detail.quantity,
        priceAtPurchase: detail.priceAtPurchase,
      }));
      await this.repository.createOrderItems(orderItemsData, tx);

      // Decrement product stock and bump updatedAt
      const now = new Date();
      for (const item of sortedItems) {
        await this.repository.decrementProductStock(item.productId, item.quantity, now, tx);
      }

      return newOrder.id;
    });

    // Fetch and return the complete committed order
    const completeOrder = await this.repository.findById(newOrderId);
    if (!completeOrder) {
      throw createError(500, "Failed to load created order");
    }
    return completeOrder;
  }

  async updateOrder(id: number, input: UpdateOrderInput) {
    const updatedOrder = await this.repository.update(id, input);
    if (!updatedOrder) {
      throw createError(404, "Order not found");
    }

    // Fetch complete order with items
    const completeOrder = await this.repository.findById(id);
    if (!completeOrder) {
      throw createError(404, "Order not found");
    }
    return completeOrder;
  }

  async deleteOrder(id: number) {
    const deletedOrder = await this.repository.delete(id);
    if (!deletedOrder) {
      throw createError(404, "Order not found");
    }
    return { message: "Order deleted successfully" };
  }
}
