# NestJS + Fastify + Drizzle + Nx Reference Monolith

A reference backend designed to teach **Nx monorepo architecture**, **NestJS (with the Fastify adapter)**, and **Drizzle ORM (PostgreSQL)** using clean Domain-Driven Design (DDD) boundaries, Zod validation, and real unit + HTTP integration tests.

---

## 🎯 What You Will Learn From This Repo

| Technology | Key Patterns Demonstrated | Where to Look |
| :--- | :--- | :--- |
| **Nx 22** | App vs. library split, `@nestjs-fastify-monolith/*` path aliases, `type:*`/`scope:*` project tags, cached task execution, dependency graph | `nx.json`, `tsconfig.base.json`, `**/project.json` |
| **NestJS 11 + Fastify** | Custom DI tokens (`Symbol`), global `ZodValidationPipe`, `ParseIntPipe`, global `AllExceptionsFilter`, Fastify plugins (`helmet`, `cors`, `compress`), graceful shutdown hooks (`enableShutdownHooks`) | `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `libs/core/src/filters/all-exceptions.filter.ts` |
| **Drizzle ORM 0.45+** | Schema-first tables & relations, typed `NodePgDatabase<typeof schema>`, SQL builder (`and`, `count`, `asc`, `for("update")`, `sql`), Relational Query API (`db.query.orders.findFirst`), concurrency-safe transactions | `libs/infrastructure/database/src/schema/`, `libs/core/src/database/database.service.ts`, `libs/domain/order/src/infrastructure/order.repository.ts` |
| **Testing (Jest 30)** | Isolated unit testing via `Test.createTestingModule()` overriding DI tokens, plus HTTP integration testing via Fastify `app.inject()` | `libs/domain/*/src/application/*.spec.ts`, `apps/api/src/app.spec.ts` |

---

## 🗂️ Nx Workspace Layout & Boundaries

Every internal import uses TypeScript path aliases defined in `tsconfig.base.json` (never deep `../../../../` relative paths). Each project declares `type:*` and `scope:*` tags in `project.json`:

| Project | Path Alias | Tags | Responsibility |
| :--- | :--- | :--- | :--- |
| `api` | `@nestjs-fastify-monolith/api` | `type:app`, `scope:api` | NestJS entrypoint, Fastify plugins, global pipe & exception filter, health check |
| `core` | `@nestjs-fastify-monolith/core` | `type:core`, `scope:shared` | `ConfigService` (Zod env validation), `DatabaseService` (Drizzle + PG pool lifecycle), `AllExceptionsFilter`, `scrypt` password & integer-cent money utilities |
| `shared` | `@nestjs-fastify-monolith/shared` | `type:shared`, `scope:shared` | Shared Zod schemas & DTOs (`PaginationQueryDto`, `idSchema`, `orderStatusSchema`) |
| `infrastructure-database` | `@nestjs-fastify-monolith/infrastructure/database` | `type:infra`, `scope:database` | Drizzle table definitions, relations, and generated SQL migrations |
| `domain-user` | `@nestjs-fastify-monolith/domain/user` | `type:domain`, `scope:user` | User CRUD, duplicate-email conflict check, `scrypt` hashing, public column projection |
| `domain-product` | `@nestjs-fastify-monolith/domain/product` | `type:domain`, `scope:product` | Product catalog CRUD with pagination |
| `domain-order` | `@nestjs-fastify-monolith/domain/order` | `type:domain`, `scope:order` | Transactional checkout (`FOR UPDATE` stock locking, `order_items`, relational queries) |

Run `npm run graph` to inspect the live Nx dependency graph in your browser.

---

## 🔄 Request Lifecycle Walkthrough (`POST /api/orders`)

Follow a single checkout request from HTTP to PostgreSQL to see how all three tools fit together:

1. **Fastify + Security Plugins (`apps/api/src/main.ts`)**: Request passes through `@fastify/cors`, `@fastify/helmet`, and `@fastify/compress`.
2. **Global Validation (`APP_PIPE: ZodValidationPipe`)**: `CreateOrderDto` validates `userId`, non-empty `items`, and rejects duplicate `productId` entries before the controller runs.
3. **Presentation (`OrderController`)**: Receives the typed `CreateOrderDto` and delegates to `OrderService`.
4. **Application (`OrderService`)**: Depends only on the `ORDER_REPOSITORY` DI token (`IOrderRepository`), keeping business logic unit-testable without PostgreSQL:
   - Sorts `items` by `productId` ascending (consistent lock order prevents deadlocks).
   - Opens a Drizzle transaction via `orderRepository.transaction(async (tx) => ...)`, passing `tx` explicitly (never mutating a shared singleton!).
   - Verifies user exists, locks each product row (`SELECT ... FOR UPDATE`), validates stock, calculates totals in exact integer cents, inserts `orders` + `order_items`, and decrements stock atomically (`stock = stock - qty`).
   - Loads the committed order with its relations via Drizzle's `db.query.orders.findFirst({ with: { user, orderItems: { with: { product } } } })`.
5. **Global Error Handling (`APP_FILTER: AllExceptionsFilter`)**: Formats `ZodValidationException` (`400` + `details`), NestJS `HttpException` (`400`/`404`/`409`), and PostgreSQL constraint codes (`23505`/`23503` → `409`, `22P02` → `400`).

---

## 🗄️ Drizzle ORM Cheat Sheet

- **Typed Relational & SQL APIs**: `DatabaseService` exposes `NodePgDatabase<typeof schema>`, enabling both SQL-style queries (`db.select().from(orders).where(and(...))`) and typed relational queries (`db.query.orders.findFirst({ with: ... })`).
- **Safe Transactions**: Always pass the `tx` handle into repository methods (`db.transaction(async (tx) => ...)`) rather than swapping a singleton property on `DatabaseService` (which corrupts concurrent requests).
- **Schema vs. Migrations**:
  - Use `npm run db:push` for rapid local prototyping (applies schema directly without migration files).
  - Use `npm run db:generate` → `npm run db:migrate` for versioned SQL migrations in `libs/infrastructure/database/src/migrations/`.

---

## 🚀 Setup & Installation

### Prerequisites

- **Node.js 24+** (pinned in `.nvmrc`)
- **PostgreSQL 14+**

### Steps

1. **Select Node 24**

   ```bash
   nvm use
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Configure environment**

   ```bash
   cp .env.example .env
   ```

   Update `DATABASE_URL` in `.env` (and optionally set `CORS_ORIGIN` for production).

4. **Push schema or run migrations**

   ```bash
   # Quick local development
   npm run db:push

   # Or generate & run SQL migrations
   npm run db:generate
   npm run db:migrate
   ```

5. **Start the server**

   ```bash
   npm run serve
   ```

   Server listens on `http://0.0.0.0:3000` (health check at `GET /`).

---

## 📡 API Endpoints

| Resource | Method | Path | Notes |
| :--- | :--- | :--- | :--- |
| **Health** | `GET` | `/` | Returns `{ status: "ok", message, timestamp }` |
| **Users** | `GET` | `/api/users?limit=10&offset=0` | Paginated `{ data, total, limit, offset }`; never returns `passwordHash` |
| | `GET` | `/api/users/:id` | `ParseIntPipe` + `404` when missing |
| | `POST` | `/api/users` | Hashes password with `crypto.scrypt`; `409` on duplicate email |
| | `PUT` | `/api/users/:id` | Updates profile fields; checks email conflicts |
| | `DELETE` | `/api/users/:id` | Deletes user (cascades orders) |
| **Products** | `GET` | `/api/products?limit=10&offset=0` | Paginated with real `count()` total |
| | `GET` | `/api/products/:id` | `404` when missing |
| | `POST` | `/api/products` | Validates decimal `price` string (`"129.99"`) and integer `stock` |
| | `PUT` | `/api/products/:id` | Partial update, bumps `updatedAt` |
| | `DELETE` | `/api/products/:id` | Returns `409` if referenced by `order_items` (`ON DELETE RESTRICT`) |
| **Orders** | `GET` | `/api/orders?limit=10&offset=0&userId=1&status=pending` | Combined `and(...)` filters + real `count()` total |
| | `GET` | `/api/orders/:id` | Returns order + user + items + products via `db.query` |
| | `POST` | `/api/orders` | Atomic checkout transaction (`{ userId, items: [{ productId, quantity }] }`) |
| | `PUT` | `/api/orders/:id` | Updates order `status` |
| | `DELETE` | `/api/orders/:id` | Deletes order (cascades `order_items`) |

---

## 🛠️ Development & Verification Commands

```bash
npm run serve         # Start dev server with hot reload (via Nx -> tsx watch)
npm run build         # Compile apps/api to dist/apps/api (via Nx)
npm run typecheck     # Workspace-wide TypeScript check
npm run test          # Run Jest suites across all Nx projects (nx run-many -t test)
npm run lint          # Run type-aware Oxlint (.oxlintrc.json)
npm run format        # Format code with Oxfmt
npm run format:check  # Verify formatting
npm run graph         # Open interactive Nx dependency graph

# Drizzle Kit
npm run db:generate   # Generate SQL migrations from schema
npm run db:migrate    # Apply SQL migrations
npm run db:push       # Push schema directly (dev)
npm run db:studio     # Open Drizzle Studio GUI
```

---

## 🧪 Testing Patterns Included

- **Unit tests with DI token mocking**:
  - `libs/domain/user/src/application/user.service.spec.ts`
  - `libs/domain/order/src/application/order.service.spec.ts`
- **NestJS + Fastify HTTP integration test (`app.inject()`)**:
  - `apps/api/src/app.spec.ts` — exercises `AppModule`, `ZodValidationPipe`, `ParseIntPipe`, and `AllExceptionsFilter` without needing a live PostgreSQL instance.
