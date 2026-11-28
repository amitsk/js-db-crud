import { Module } from "@nestjs/common";
import { OrderService } from "./application/order.service";
import { ORDER_REPOSITORY } from "./domain/order.repository.interface";
import { OrderRepository } from "./infrastructure/order.repository";
import { OrderController } from "./presentation/order.controller";

@Module({
  controllers: [OrderController],
  providers: [
    OrderService,
    {
      provide: ORDER_REPOSITORY,
      useClass: OrderRepository,
    },
  ],
  exports: [OrderService, ORDER_REPOSITORY],
})
export class OrderModule {}
