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
import type { PaginatedResult } from "@nestjs-fastify-monolith/core";
import { OrderService } from "../application/order.service";
import type { OrderSummary, OrderWithDetails } from "../domain/order.entity";
import { CreateOrderDto, ListOrdersQueryDto, UpdateOrderDto } from "./order.dto";

@Controller("api/orders")
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Get()
  async findAll(@Query() query: ListOrdersQueryDto): Promise<PaginatedResult<OrderSummary>> {
    return await this.orderService.findAll(query.limit, query.offset, {
      userId: query.userId,
      status: query.status,
    });
  }

  @Get(":id")
  async findById(@Param("id", ParseIntPipe) id: number): Promise<OrderWithDetails> {
    return await this.orderService.findById(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createOrderDto: CreateOrderDto): Promise<OrderWithDetails> {
    return await this.orderService.create(createOrderDto);
  }

  @Put(":id")
  async update(
    @Param("id", ParseIntPipe) id: number,
    @Body() updateOrderDto: UpdateOrderDto,
  ): Promise<OrderWithDetails> {
    return await this.orderService.updateStatus(id, updateOrderDto.status);
  }

  @Delete(":id")
  async delete(@Param("id", ParseIntPipe) id: number): Promise<{ message: string }> {
    return await this.orderService.delete(id);
  }
}
