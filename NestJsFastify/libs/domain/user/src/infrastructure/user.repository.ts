import { Injectable } from "@nestjs/common";
import { asc, count, eq } from "drizzle-orm";
import { DatabaseService } from "@nestjs-fastify-monolith/core";
import { users } from "@nestjs-fastify-monolith/infrastructure/database";
import { User, type CreateUserRecord, type UpdateUserRecord } from "../domain/user.entity";
import type { IUserRepository } from "../domain/user.repository.interface";

const publicUserColumns = {
  id: users.id,
  email: users.email,
  name: users.name,
  role: users.role,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

@Injectable()
export class UserRepository implements IUserRepository {
  constructor(private readonly databaseService: DatabaseService) {}

  async findAll(limit: number, offset: number): Promise<{ items: User[]; total: number }> {
    const [rows, totalRows] = await Promise.all([
      this.databaseService.db
        .select(publicUserColumns)
        .from(users)
        .orderBy(asc(users.id))
        .limit(limit)
        .offset(offset),
      this.databaseService.db.select({ total: count() }).from(users),
    ]);

    return {
      items: rows.map((row) => User.create(row)),
      total: totalRows.at(0)?.total ?? 0,
    };
  }

  async findById(id: number): Promise<User | null> {
    const rows = await this.databaseService.db
      .select(publicUserColumns)
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    const row = rows.at(0);
    return row ? User.create(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const rows = await this.databaseService.db
      .select(publicUserColumns)
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    const row = rows.at(0);
    return row ? User.create(row) : null;
  }

  async create(userData: CreateUserRecord): Promise<User> {
    const [row] = await this.databaseService.db
      .insert(users)
      .values(userData)
      .returning(publicUserColumns);

    return User.create(row);
  }

  async update(id: number, userData: UpdateUserRecord): Promise<User | null> {
    const rows = await this.databaseService.db
      .update(users)
      .set({ ...userData, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning(publicUserColumns);

    const row = rows.at(0);
    return row ? User.create(row) : null;
  }

  async delete(id: number): Promise<boolean> {
    const rows = await this.databaseService.db
      .delete(users)
      .where(eq(users.id, id))
      .returning({ id: users.id });

    return rows.length > 0;
  }
}
