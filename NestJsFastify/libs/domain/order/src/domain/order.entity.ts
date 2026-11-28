export interface OrderProps {
  id: number;
  userId: number;
  totalAmount: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderUserSummary {
  id: number;
  email: string;
  name: string;
}

export interface OrderItemProductSummary {
  id: number;
  name: string;
  price: string;
}

export interface OrderItemDetail {
  orderId: number;
  productId: number;
  quantity: number;
  priceAtPurchase: string;
  product: OrderItemProductSummary | null;
}

export interface OrderWithDetails {
  order: Order;
  user: OrderUserSummary | null;
  items: OrderItemDetail[];
}

export interface OrderSummary {
  order: Order;
  user: OrderUserSummary | null;
}

export interface CreateOrderRecord {
  userId: number;
  totalAmount: string;
  status: string;
}

export interface CreateOrderItemRecord {
  orderId: number;
  productId: number;
  quantity: number;
  priceAtPurchase: string;
}

export interface OrderProductSnapshot {
  id: number;
  name: string;
  price: string;
  stock: number;
}

export class Order {
  constructor(
    public readonly id: number,
    public readonly userId: number,
    public readonly totalAmount: string,
    public readonly status: string,
    public readonly createdAt: Date,
    public readonly updatedAt: Date,
  ) {}

  static create(props: OrderProps): Order {
    return new Order(
      props.id,
      props.userId,
      props.totalAmount,
      props.status,
      props.createdAt,
      props.updatedAt,
    );
  }
}
