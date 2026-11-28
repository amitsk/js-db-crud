import createError from "http-errors";
import { hashPassword } from "../../shared/utils/password";
import type { UserRepository } from "./user.repository";
import type { CreateUserInput, UpdateUserInput } from "./user.schema";

export class UserService {
  constructor(private repository: UserRepository) {}

  async listUsers(limit: number, offset: number) {
    return await this.repository.findAll(limit, offset);
  }

  async getUserById(id: number) {
    const user = await this.repository.findById(id);
    if (!user) {
      throw createError(404, "User not found");
    }
    return user;
  }

  async createUser(input: CreateUserInput) {
    // Check if email already exists
    const existingUser = await this.repository.findByEmail(input.email);
    if (existingUser) {
      throw createError(409, "Email already exists");
    }

    const passwordHash = await hashPassword(input.password);

    return await this.repository.create({
      email: input.email,
      passwordHash,
      name: input.name,
      role: input.role || "customer",
    });
  }

  async updateUser(id: number, input: UpdateUserInput) {
    const existingUser = await this.repository.findById(id);
    if (!existingUser) {
      throw createError(404, "User not found");
    }

    // If email is being updated, check for conflicts
    if (input.email && input.email !== existingUser.email) {
      const emailExists = await this.repository.findByEmail(input.email);
      if (emailExists) {
        throw createError(409, "Email already exists");
      }
    }

    const updatedUser = await this.repository.update(id, input);
    if (!updatedUser) {
      throw createError(404, "User not found");
    }

    return updatedUser;
  }

  async deleteUser(id: number) {
    const deletedUser = await this.repository.delete(id);
    if (!deletedUser) {
      throw createError(404, "User not found");
    }
    return { message: "User deleted successfully" };
  }
}
