import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { PaginationQueryDto } from "@nestjs-fastify-monolith/shared";
import { UserService } from "../application/user.service";
import {
  CreateUserDto,
  UpdateUserDto,
  type UserResponseDto,
  type UsersListResponseDto,
} from "./user.dto";

@Controller("api/users")
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  async findAll(@Query() query: PaginationQueryDto): Promise<UsersListResponseDto> {
    return await this.userService.findAll(query.limit, query.offset);
  }

  @Get(":id")
  async findById(@Param("id", ParseIntPipe) id: number): Promise<UserResponseDto> {
    return await this.userService.findById(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createUserDto: CreateUserDto): Promise<UserResponseDto> {
    return await this.userService.create(createUserDto);
  }

  @Put(":id")
  async update(
    @Param("id", ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
  ): Promise<UserResponseDto> {
    return await this.userService.update(id, updateUserDto);
  }

  @Delete(":id")
  async delete(@Param("id", ParseIntPipe) id: number): Promise<{ message: string }> {
    return await this.userService.delete(id);
  }
}
