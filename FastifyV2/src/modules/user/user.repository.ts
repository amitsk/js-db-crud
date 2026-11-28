import { asc, eq } from "drizzle-orm";
import type { Database } from "../../db/index";
import { users, type NewUser } from "../../db/schema/index";

const publicUserColumns = {
  id: users.id,
  email: users.email,
  name: users.name,
  role: users.role,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

export class UserRepository {
  constructor(private db: Database) {}

  async findAll(limit: number, offset: number) {
    return await this.db
      .select(publicUserColumns)
      .from(users)
      .orderBy(asc(users.id))
      .limit(limit)
      .offset(offset);
  }

  async findById(id: number) {
    const result = await this.db
      .select(publicUserColumns)
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return result.at(0) ?? null;
  }

  async findByEmail(email: string) {
    const result = await this.db
      .select(publicUserColumns)
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    return result.at(0) ?? null;
  }

  async create(data: NewUser) {
    const result = await this.db.insert(users).values(data).returning(publicUserColumns);
    return result[0];
  }

  async update(id: number, data: Partial<NewUser>) {
    const result = await this.db
      .update(users)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning(publicUserColumns);
    return result.at(0) ?? null;
  }

  async delete(id: number) {
    const result = await this.db.delete(users).where(eq(users.id, id)).returning({ id: users.id });
    return result.at(0) ?? null;
  }
}
