import Fastify, { type FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "./db";
import { registerRoutes } from "./app";
import { createErrorHandler } from "./shared/error-handler";

type AnyFn = (...args: unknown[]) => unknown;

describe("complex app routes", () => {
  let app: FastifyInstance;

  beforeEach(() => {
    app = Fastify({ logger: false });
    app.setErrorHandler(createErrorHandler("test"));
  });

  afterEach(async () => {
    await app.close();
  });

  it("compiles all routes with Zod response schemas and serves health check", async () => {
    app.decorate("db", {} as unknown as Database);
    await registerRoutes(app);

    const response = await app.inject({
      method: "GET",
      url: "/",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      status: "ok",
      version: "2.0.0",
    });
  });

  it("serializes GET /api/users with Zod response schema and excludes passwordHash", async () => {
    const now = new Date("2026-11-27T00:00:00.000Z");
    const selectChain = {
      from: vi.fn<AnyFn>().mockReturnThis(),
      orderBy: vi.fn<AnyFn>().mockReturnThis(),
      limit: vi.fn<AnyFn>().mockReturnThis(),
      offset: vi.fn<() => Promise<unknown>>().mockResolvedValue([
        {
          id: 1,
          email: "alice@example.com",
          name: "Alice",
          role: "customer",
          createdAt: now,
          updatedAt: now,
        },
      ]),
    };

    app.decorate("db", {
      select: vi.fn<AnyFn>().mockReturnValue(selectChain),
    } as unknown as Database);

    await registerRoutes(app);

    const response = await app.inject({
      method: "GET",
      url: "/api/users?limit=10&offset=0",
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body).toEqual([
      {
        id: 1,
        email: "alice@example.com",
        name: "Alice",
        role: "customer",
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    ]);
    expect(body[0]).not.toHaveProperty("passwordHash");
  });

  it("returns 400 with validation details when request validation fails", async () => {
    app.decorate("db", {} as unknown as Database);
    await registerRoutes(app);

    const response = await app.inject({
      method: "POST",
      url: "/api/users",
      payload: {
        email: "not-an-email",
        password: "short",
        name: "",
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      error: "Validation error",
      statusCode: 400,
    });
    expect(Array.isArray(response.json().details)).toBe(true);
  });
});
