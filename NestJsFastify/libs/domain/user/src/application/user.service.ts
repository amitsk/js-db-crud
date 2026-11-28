import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { hashPassword, type PaginatedResult } from "@nestjs-fastify-monolith/core";
import type { UpdateUserRecord, User } from "../domain/user.entity";
import { USER_REPOSITORY, type IUserRepository } from "../domain/user.repository.interface";

export interface CreateUserInput {
  email: string;
  password: string;
  name: string;
  role?: string;
}

@Injectable()
export class UserService {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
  ) {}

  async findAll(limit: number, offset: number): Promise<PaginatedResult<User>> {
    const { items, total } = await this.userRepository.findAll(limit, offset);
    return { data: items, total, limit, offset };
  }

  async findById(id: number): Promise<User> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new NotFoundException("User not found");
    }
    return user;
  }

  async create(input: CreateUserInput): Promise<User> {
    const existing = await this.userRepository.findByEmail(input.email);
    if (existing) {
      throw new ConflictException("Email already exists");
    }

    const passwordHash = await hashPassword(input.password);
    return await this.userRepository.create({
      email: input.email,
      passwordHash,
      name: input.name,
      role: input.role ?? "customer",
    });
  }

  async update(id: number, input: UpdateUserRecord): Promise<User> {
    const existing = await this.userRepository.findById(id);
    if (!existing) {
      throw new NotFoundException("User not found");
    }

    if (input.email && input.email !== existing.email) {
      const conflict = await this.userRepository.findByEmail(input.email);
      if (conflict) {
        throw new ConflictException("Email already exists");
      }
    }

    const updated = await this.userRepository.update(id, input);
    if (!updated) {
      throw new NotFoundException("User not found");
    }
    return updated;
  }

  async delete(id: number): Promise<{ message: string }> {
    const deleted = await this.userRepository.delete(id);
    if (!deleted) {
      throw new NotFoundException("User not found");
    }
    return { message: "User deleted successfully" };
  }
}
