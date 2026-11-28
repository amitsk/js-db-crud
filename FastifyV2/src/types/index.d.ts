import type { Database, DatabaseTransaction } from "../db/index";

declare module "fastify" {
  interface FastifyInstance {
    db: Database;
    tx: <T>(callback: (tx: DatabaseTransaction) => Promise<T>) => Promise<T>;
  }
}
