import { describe, expect, it, vi } from "vitest";
import type { DatabaseExecutor } from "../../db";
import type { OrderRepository } from "./order.repository";
import { OrderService } from "./order.service";

function createMockOrderRepo() {
  const fakeTx = {} as DatabaseExecutor;
  return {
    transaction: vi.fn<OrderRepository["transaction"]>(async (cb) => await cb(fakeTx)),
    findAll: vi.fn<OrderRepository["findAll"]>(),
    findById: vi.fn<OrderRepository["findById"]>(),
    create: vi.fn<OrderRepository["create"]>(),
    createOrderItems: vi.fn<OrderRepository["createOrderItems"]>(),
    update: vi.fn<OrderRepository["update"]>(),
    delete: vi.fn<OrderRepository["delete"]>(),
    getProductByIdForUpdate: vi.fn<OrderRepository["getProductByIdForUpdate"]>(),
    decrementProductStock: vi.fn<OrderRepository["decrementProductStock"]>(),
    getUserById: vi.fn<OrderRepository["getUserById"]>(),
  };
}

describe("OrderService", () => {
  it("locks products in ascending productId order, computes exact cents, and reads after commit", async () => {
    const repo = createMockOrderRepo();
    const now = new Date("2026-11-27T00:00:00.000Z");

    const events: string[] = [];
    repo.transaction.mockImplementation(async (cb) => {
      events.push("tx:start");
      const result = await cb({} as DatabaseExecutor);
      events.push("tx:commit");
      return result;
    });

    repo.getUserById.mockResolvedValue({ id: 1 });
    repo.getProductByIdForUpdate.mockImplementation(async (id) => {
      events.push(`lock:${id}`);
      if (id === 1) {
        return {
          id: 1,
          name: "Item A",
          description: null,
          price: "0.10",
          stock: 10,
          createdAt: now,
          updatedAt: now,
        };
      }
      return {
        id: 2,
        name: "Item B",
        description: null,
        price: "0.20",
        stock: 10,
        createdAt: now,
        updatedAt: now,
      };
    });

    repo.create.mockResolvedValue({
      id: 42,
      userId: 1,
      totalAmount: "0.30",
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
    repo.createOrderItems.mockResolvedValue([]);
    repo.decrementProductStock.mockResolvedValue(undefined);
    repo.findById.mockImplementation(async (id) => {
      events.push(`findById:${id}`);
      return {
        order: {
          id,
          userId: 1,
          totalAmount: "0.30",
          status: "pending",
          createdAt: now,
          updatedAt: now,
        },
        user: { id: 1, email: "alice@example.com", name: "Alice" },
        items: [],
      };
    });

    const service = new OrderService(repo as unknown as OrderRepository);
    const result = await service.createOrder({
      userId: 1,
      status: "pending",
      // Intentionally unsorted to verify lock ordering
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
    // Locks acquired in ascending productId order, and findById runs AFTER tx commit
    expect(events).toEqual(["tx:start", "lock:1", "lock:2", "tx:commit", "findById:42"]);
  });

  it("throws 400 when product stock is insufficient", async () => {
    const repo = createMockOrderRepo();
    const now = new Date();
    repo.getUserById.mockResolvedValue({ id: 1 });
    repo.getProductByIdForUpdate.mockResolvedValue({
      id: 1,
      name: "Keyboard",
      description: null,
      price: "99.99",
      stock: 1,
      createdAt: now,
      updatedAt: now,
    });

    const service = new OrderService(repo as unknown as OrderRepository);
    await expect(
      service.createOrder({
        userId: 1,
        status: "pending",
        items: [{ productId: 1, quantity: 3 }],
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(repo.create).not.toHaveBeenCalled();
  });
});
