import { ConflictException, NotFoundException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { verifyPassword } from "@nestjs-fastify-monolith/core";
import { User } from "../domain/user.entity";
import { USER_REPOSITORY, type IUserRepository } from "../domain/user.repository.interface";
import { UserService } from "./user.service";

function createMockUserRepo(): jest.Mocked<IUserRepository> {
  return {
    findAll: jest.fn(),
    findById: jest.fn(),
    findByEmail: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
}

describe("UserService", () => {
  let service: UserService;
  let repo: jest.Mocked<IUserRepository>;

  beforeEach(async () => {
    repo = createMockUserRepo();

    const moduleRef = await Test.createTestingModule({
      providers: [
        UserService,
        {
          provide: USER_REPOSITORY,
          useValue: repo,
        },
      ],
    }).compile();

    service = moduleRef.get(UserService);
  });

  it("throws ConflictException (409) when email already exists", async () => {
    const now = new Date();
    repo.findByEmail.mockResolvedValue(
      User.create({
        id: 1,
        email: "dup@example.com",
        name: "Existing",
        role: "customer",
        createdAt: now,
        updatedAt: now,
      }),
    );

    await expect(
      service.create({
        email: "dup@example.com",
        password: "password123",
        name: "Duplicate",
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("hashes password with scrypt before saving", async () => {
    const now = new Date();
    repo.findByEmail.mockResolvedValue(null);
    repo.create.mockImplementation(async (record) =>
      User.create({
        id: 1,
        email: record.email,
        name: record.name,
        role: record.role,
        createdAt: now,
        updatedAt: now,
      }),
    );

    const user = await service.create({
      email: "alice@example.com",
      password: "supersecretpassword",
      name: "Alice",
    });

    expect(user.email).toBe("alice@example.com");
    const persisted = repo.create.mock.calls[0][0];
    expect(persisted.passwordHash).not.toContain("supersecretpassword");
    await expect(verifyPassword("supersecretpassword", persisted.passwordHash)).resolves.toBe(true);
  });

  it("throws NotFoundException (404) when user does not exist", async () => {
    repo.findById.mockResolvedValue(null);

    await expect(service.findById(999)).rejects.toBeInstanceOf(NotFoundException);
  });
});
