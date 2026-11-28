import type {
  CreateOrderItemRecord,
  CreateOrderRecord,
  Order,
  OrderProductSnapshot,
  OrderSummary,
  OrderWithDetails,
} from "./order.entity";

export const ORDER_REPOSITORY = Symbol("ORDER_REPOSITORY");

export interface ListOrdersFilters {
  userId?: number;
  status?: string;
}

export interface IOrderRepository {
  transaction<T>(callback: (tx: unknown) => Promise<T>): Promise<T>;
  findAll(
    limit: number,
    offset: number,
    filters?: ListOrdersFilters,
  ): Promise<{ items: OrderSummary[]; total: number }>;
  findById(id: number, tx?: unknown): Promise<OrderWithDetails | null>;
  userExists(userId: number, tx?: unknown): Promise<boolean>;
  getProductByIdForUpdate(productId: number, tx?: unknown): Promise<OrderProductSnapshot | null>;
  create(order: CreateOrderRecord, tx?: unknown): Promise<Order>;
  createOrderItems(items: CreateOrderItemRecord[], tx?: unknown): Promise<void>;
  decrementProductStock(
    productId: number,
    quantity: number,
    updatedAt: Date,
    tx?: unknown,
  ): Promise<void>;
  updateStatus(id: number, status: string): Promise<Order | null>;
  delete(id: number): Promise<boolean>;
}
