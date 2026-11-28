import "reflect-metadata";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { Test } from "@nestjs/testing";
import { ConfigService, DatabaseService } from "@nestjs-fastify-monolith/core";
import {
  PRODUCT_REPOSITORY,
  type IProductRepository,
} from "@nestjs-fastify-monolith/domain/product";
import { USER_REPOSITORY, User, type IUserRepository } from "@nestjs-fastify-monolith/domain/user";
import { AppModule } from "./app.module";

describe("API integration (NestJS + Fastify)", () => {
  let app: NestFastifyApplication;
  let userRepo: jest.Mocked<IUserRepository>;
  let productRepo: jest.Mocked<IProductRepository>;

  beforeEach(async () => {
    userRepo = {
      findAll: jest.fn(),
      findById: jest.fn(),
      findByEmail: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    productRepo = {
      findAll: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ConfigService)
      .useValue({
        nodeEnv: "test",
        port: 3000,
        host: "127.0.0.1",
        databaseUrl: "postgresql://user:pass@localhost:5432/test",
        corsOrigin: true,
        isDevelopment: false,
        isProduction: false,
        isTest: true,
      })
      .overrideProvider(DatabaseService)
      .useValue({
        onModuleInit: jest.fn(),
        onModuleDestroy: jest.fn(),
      })
      .overrideProvider(USER_REPOSITORY)
      .useValue(userRepo)
      .overrideProvider(PRODUCT_REPOSITORY)
      .useValue(productRepo)
      .compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterEach(async () => {
    await app.close();
  });

  it("GET / returns health status", async () => {
    const response = await app.inject({ method: "GET", url: "/" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      status: "ok",
      message: "NestJS + Fastify + Drizzle ORM API",
    });
  });

  it("GET /api/users returns paginated users without passwordHash", async () => {
    const now = new Date("2026-11-27T00:00:00.000Z");
    userRepo.findAll.mockResolvedValue({
      items: [
        User.create({
          id: 1,
          email: "alice@example.com",
          name: "Alice",
          role: "customer",
          createdAt: now,
          updatedAt: now,
        }),
      ],
      total: 1,
    });

    const response = await app.inject({ method: "GET", url: "/api/users?limit=10&offset=0" });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.total).toBe(1);
    expect(body.data).toHaveLength(1);
    expect(body.data[0]).not.toHaveProperty("passwordHash");
  });

  it("POST /api/orders rejects duplicate productId via global ZodValidationPipe", async () => {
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
      statusCode: 400,
      error: "Validation error",
    });
    expect(Array.isArray(response.json().details)).toBe(true);
  });

  it("GET /api/users/:id rejects non-integer ids via ParseIntPipe", async () => {
    const response = await app.inject({ method: "GET", url: "/api/users/abc" });

    expect(response.statusCode).toBe(400);
  });

  it("DELETE /api/products/:id maps PG foreign key error (23503) to 409 Conflict", async () => {
    const pgError = Object.assign(new Error("Failed query"), {
      cause: { code: "23503" },
    });
    productRepo.delete.mockRejectedValue(pgError);

    const response = await app.inject({ method: "DELETE", url: "/api/products/1" });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({
      statusCode: 409,
      error: "Operation violates a foreign key constraint",
    });
  });
});
