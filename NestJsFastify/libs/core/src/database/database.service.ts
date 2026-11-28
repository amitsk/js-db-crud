import { Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { schema } from "@nestjs-fastify-monolith/infrastructure/database";
import { ConfigService } from "../config";

export type Database = NodePgDatabase<typeof schema>;
export type DatabaseTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type DatabaseExecutor = Database | DatabaseTransaction;

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private pool?: Pool;
  private _db?: Database;

  constructor(private readonly config: ConfigService) {}

  get db(): Database {
    if (!this._db) {
      throw new Error("DatabaseService has not been initialized yet");
    }
    return this._db;
  }

  onModuleInit() {
    this.pool = new Pool({
      connectionString: this.config.databaseUrl,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

    this._db = drizzle(this.pool, { schema });
  }

  async transaction<T>(callback: (tx: DatabaseTransaction) => Promise<T>): Promise<T> {
    return await this.db.transaction(async (tx) => await callback(tx));
  }

  async onModuleDestroy() {
    if (this.pool) {
      await this.pool.end();
    }
  }
}
