import { BadRequestException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { Order } from "../domain/order.entity";
import { ORDER_REPOSITORY, type IOrderRepository } from "../domain/order.repository.interface";
import { OrderService } from "./order.service";

function createMockOrderRepo() {
  return {
    transaction: jest.fn(
      async (cb: (tx: unknown) => Promise<unknown>) => await cb({}),
    ) as jest.Mocked<IOrderRepository>["transaction"],
    findAll: jest.fn<
      ReturnType<IOrderRepository["findAll"]>,
      Parameters<IOrderRepository["findAll"]>
    >(),
    findById: jest.fn<
      ReturnType<IOrderRepository["findById"]>,
      Parameters<IOrderRepository["findById"]>
    >(),
    userExists: jest.fn<
      ReturnType<IOrderRepository["userExists"]>,
      Parameters<IOrderRepository["userExists"]>
    >(),
    getProductByIdForUpdate: jest.fn<
      ReturnType<IOrderRepository["getProductByIdForUpdate"]>,
      Parameters<IOrderRepository["getProductByIdForUpdate"]>
    >(),
    create: jest.fn<
      ReturnType<IOrderRepository["create"]>,
      Parameters<IOrderRepository["create"]>
    >(),
    createOrderItems: jest.fn<
      ReturnType<IOrderRepository["createOrderItems"]>,
      Parameters<IOrderRepository["createOrderItems"]>
    >(),
    decrementProductStock: jest.fn<
      ReturnType<IOrderRepository["decrementProductStock"]>,
      Parameters<IOrderRepository["decrementProductStock"]>
    >(),
    updateStatus: jest.fn<
      ReturnType<IOrderRepository["updateStatus"]>,
      Parameters<IOrderRepository["updateStatus"]>
    >(),
    delete: jest.fn<
      ReturnType<IOrderRepository["delete"]>,
      Parameters<IOrderRepository["delete"]>
    >(),
  };
}

describe("OrderService", () => {
  let service: OrderService;
  let repo: ReturnType<typeof createMockOrderRepo>;

  beforeEach(async () => {
    repo = createMockOrderRepo();

    const moduleRef = await Test.createTestingModule({
      providers: [
        OrderService,
        {
          provide: ORDER_REPOSITORY,
          useValue: repo,
        },
      ],
    }).compile();

    service = moduleRef.get(OrderService);
  });

  it("locks products in ascending order, computes exact cents, and reads after commit", async () => {
    const now = new Date("2026-11-27T00:00:00.000Z");
    const events: string[] = [];

    repo.transaction.mockImplementation(async (cb) => {
      events.push("tx:start");
      const result = await cb({});
      events.push("tx:commit");
      return result;
    });

    repo.userExists.mockResolvedValue(true);
    repo.getProductByIdForUpdate.mockImplementation(async (productId) => {
      events.push(`lock:${productId}`);
      return productId === 1
        ? { id: 1, name: "Item A", price: "0.10", stock: 10 }
        : { id: 2, name: "Item B", price: "0.20", stock: 10 };
    });

    repo.create.mockResolvedValue(
      Order.create({
        id: 42,
        userId: 1,
        totalAmount: "0.30",
        status: "pending",
        createdAt: now,
        updatedAt: now,
      }),
    );
    repo.createOrderItems.mockResolvedValue(undefined);
    repo.decrementProductStock.mockResolvedValue(undefined);
    repo.findById.mockImplementation(async (id) => {
      events.push(`findById:${id}`);
      return {
        order: Order.create({
          id,
          userId: 1,
          totalAmount: "0.30",
          status: "pending",
          createdAt: now,
          updatedAt: now,
        }),
        user: { id: 1, email: "alice@example.com", name: "Alice" },
        items: [],
      };
    });

    const result = await service.create({
      userId: 1,
      items: [
        { productId: 2, quantity: 1 },
        { productId: 1, quantity: 1 },
      ],
    });

    expect(result.order.totalAmount).toBe("0.30");
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ totalAmount: "0.30" }),
      expect.anything(),
    );
    expect(events).toEqual(["tx:start", "lock:1", "lock:2", "tx:commit", "findById:42"]);
  });

  it("throws BadRequestException (400) when stock is insufficient", async () => {
    repo.userExists.mockResolvedValue(true);
    repo.getProductByIdForUpdate.mockResolvedValue({
      id: 1,
      name: "Keyboard",
      price: "99.99",
      stock: 1,
    });

    await expect(
      service.create({
        userId: 1,
        items: [{ productId: 1, quantity: 5 }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(repo.create).not.toHaveBeenCalled();
  });
});
