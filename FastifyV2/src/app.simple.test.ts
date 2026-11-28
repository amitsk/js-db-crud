import Fastify, { type FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "./db";
import { registerRoutes } from "./app.simple";
import { createErrorHandler } from "./shared/error-handler";
import { verifyPassword } from "./shared/utils/password";

type AnyFn = (...args: unknown[]) => unknown;

describe("simple app routes", () => {
  let app: FastifyInstance;

  beforeEach(() => {
    app = Fastify({ logger: false });
    app.setErrorHandler(createErrorHandler("test"));
  });

  afterEach(async () => {
    await app.close();
  });

  it("responds to the health check", async () => {
    await registerRoutes(app);

    const response = await app.inject({
      method: "GET",
      url: "/",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      status: "ok",
      message: "Fastify + Drizzle ORM API",
    });
  });

  it("returns 400 with validation details on invalid payloads (including duplicate productIds)", async () => {
    await registerRoutes(app);

    const response = await app.inject({
      method: "POST",
      url: "/api/orders",
      payload: {
        userId: 1,
        items: [
          { productId: 5, quantity: 1 },
          { productId: 5, quantity: 2 },
        ],
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      error: "Validation error",
      statusCode: 400,
    });
    expect(Array.isArray(response.json().details)).toBe(true);
  });

  it("combines userId and status filters in a single where() clause on GET /api/orders", async () => {
    const whereSpy = vi.fn<AnyFn>();
    const now = new Date("2026-11-27T00:00:00.000Z");
    const mockOrderRow = {
      order: {
        id: 1,
        userId: 2,
        totalAmount: "19.99",
        status: "pending",
        createdAt: now,
        updatedAt: now,
      },
      user: { id: 2, email: "alice@example.com", name: "Alice" },
    };

    const queryChain = {
      from: vi.fn<AnyFn>().mockReturnThis(),
      leftJoin: vi.fn<AnyFn>().mockReturnThis(),
      where: (...args: unknown[]) => {
        whereSpy(...args);
        return queryChain;
      },
      orderBy: vi.fn<AnyFn>().mockReturnThis(),
      limit: vi.fn<AnyFn>().mockReturnThis(),
      offset: vi.fn<() => Promise<unknown>>().mockResolvedValue([mockOrderRow]),
    };

    app.decorate("db", {
      select: vi.fn<AnyFn>().mockReturnValue(queryChain),
    } as unknown as Database);

    await registerRoutes(app);

    const response = await app.inject({
      method: "GET",
      url: "/api/orders?userId=2&status=pending",
    });

    expect(response.statusCode).toBe(200);
    // Regression check: where() must be called once with a combined AND predicate
    expect(whereSpy).toHaveBeenCalledTimes(1);
    expect(response.json()).toHaveLength(1);
  });

  it("hashes user passwords with scrypt and omits passwordHash in POST /api/users", async () => {
    const now = new Date("2026-11-27T00:00:00.000Z");
    let insertedValues: Record<string, unknown> | undefined;

    const selectChain = {
      from: vi.fn<AnyFn>().mockReturnThis(),
      where: vi.fn<AnyFn>().mockReturnThis(),
      limit: vi.fn<() => Promise<unknown>>().mockResolvedValue([]),
    };
    const insertChain = {
      values: vi.fn<(vals: Record<string, unknown>) => unknown>((vals) => {
        insertedValues = vals;
        return {
          returning: vi.fn<() => Promise<unknown>>().mockResolvedValue([
            {
              id: 1,
              email: vals.email,
              name: vals.name,
              role: vals.role,
              createdAt: now,
              updatedAt: now,
            },
          ]),
        };
      }),
    };

    app.decorate("db", {
      select: vi.fn<AnyFn>().mockReturnValue(selectChain),
      insert: vi.fn<AnyFn>().mockReturnValue(insertChain),
    } as unknown as Database);

    await registerRoutes(app);

    const response = await app.inject({
      method: "POST",
      url: "/api/users",
      payload: {
        email: "alice@example.com",
        password: "supersecretpassword",
        name: "Alice",
      },
    });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body).not.toHaveProperty("passwordHash");
    expect(body.email).toBe("alice@example.com");

    expect(typeof insertedValues?.passwordHash).toBe("string");
    expect(insertedValues?.passwordHash).not.toBe("hashed_supersecretpassword");
    await expect(
      verifyPassword("supersecretpassword", insertedValues?.passwordHash as string),
    ).resolves.toBe(true);
  });

  it("maps PostgreSQL FK restrict violation (23503) to 409 Conflict", async () => {
    const pgError = Object.assign(new Error("Failed query"), {
      cause: { code: "23503" },
    });

    const deleteChain = {
      where: vi.fn<AnyFn>().mockReturnThis(),
      returning: vi.fn<() => Promise<unknown>>().mockRejectedValue(pgError),
    };

    app.decorate("db", {
      delete: vi.fn<AnyFn>().mockReturnValue(deleteChain),
    } as unknown as Database);

    await registerRoutes(app);

    const response = await app.inject({
      method: "DELETE",
      url: "/api/products/1",
    });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({
      error: "Operation violates a foreign key constraint",
      statusCode: 409,
    });
  });
});
