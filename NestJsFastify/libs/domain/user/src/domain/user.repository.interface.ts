import type { CreateUserRecord, UpdateUserRecord, User } from "./user.entity";

export const USER_REPOSITORY = Symbol("USER_REPOSITORY");

export interface IUserRepository {
  findAll(limit: number, offset: number): Promise<{ items: User[]; total: number }>;
  findById(id: number): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  create(user: CreateUserRecord): Promise<User>;
  update(id: number, user: UpdateUserRecord): Promise<User | null>;
  delete(id: number): Promise<boolean>;
}
