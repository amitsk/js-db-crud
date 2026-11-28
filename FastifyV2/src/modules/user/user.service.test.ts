import { describe, expect, it, vi } from "vitest";
import { verifyPassword } from "../../shared/utils/password";
import type { UserRepository } from "./user.repository";
import { UserService } from "./user.service";

function createMockUserRepo() {
  return {
    findAll: vi.fn<UserRepository["findAll"]>(),
    findById: vi.fn<UserRepository["findById"]>(),
    findByEmail: vi.fn<UserRepository["findByEmail"]>(),
    create: vi.fn<UserRepository["create"]>(),
    update: vi.fn<UserRepository["update"]>(),
    delete: vi.fn<UserRepository["delete"]>(),
  };
}

describe("UserService", () => {
  it("throws 409 when creating a user with an existing email", async () => {
    const repo = createMockUserRepo();
    repo.findByEmail.mockResolvedValue({
      id: 1,
      email: "dup@example.com",
      name: "Existing",
      role: "customer",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const service = new UserService(repo as unknown as UserRepository);
    await expect(
      service.createUser({
        email: "dup@example.com",
        password: "password123",
        name: "New User",
        role: "customer",
      }),
    ).rejects.toMatchObject({ statusCode: 409, message: "Email already exists" });
  });

  it("hashes passwords with scrypt before persisting", async () => {
    const repo = createMockUserRepo();
    repo.findByEmail.mockResolvedValue(null);
    repo.create.mockImplementation(async (data) => ({
      id: 1,
      email: data.email,
      name: data.name,
      role: data.role ?? "customer",
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    const service = new UserService(repo as unknown as UserRepository);
    const created = await service.createUser({
      email: "alice@example.com",
      password: "password123",
      name: "Alice",
      role: "customer",
    });

    expect(created.email).toBe("alice@example.com");
    const persisted = repo.create.mock.calls[0][0];
    expect(persisted.passwordHash).not.toContain("password123");
    await expect(verifyPassword("password123", persisted.passwordHash)).resolves.toBe(true);
  });

  it("throws 404 when getting a nonexistent user", async () => {
    const repo = createMockUserRepo();
    repo.findById.mockResolvedValue(null);

    const service = new UserService(repo as unknown as UserRepository);
    await expect(service.getUserById(999)).rejects.toMatchObject({
      statusCode: 404,
      message: "User not found",
    });
  });
});
