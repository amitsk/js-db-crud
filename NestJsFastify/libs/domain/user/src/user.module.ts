import { Module } from "@nestjs/common";
import { UserService } from "./application/user.service";
import { USER_REPOSITORY } from "./domain/user.repository.interface";
import { UserRepository } from "./infrastructure/user.repository";
import { UserController } from "./presentation/user.controller";

@Module({
  controllers: [UserController],
  providers: [
    UserService,
    {
      provide: USER_REPOSITORY,
      useClass: UserRepository,
    },
  ],
  exports: [UserService, USER_REPOSITORY],
})
export class UserModule {}
