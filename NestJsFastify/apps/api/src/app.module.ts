import { Module } from "@nestjs/common";
import { APP_FILTER, APP_PIPE } from "@nestjs/core";
import { ZodValidationPipe } from "nestjs-zod";
import { AllExceptionsFilter, CoreModule } from "@nestjs-fastify-monolith/core";
import { OrderModule } from "@nestjs-fastify-monolith/domain/order";
import { ProductModule } from "@nestjs-fastify-monolith/domain/product";
import { UserModule } from "@nestjs-fastify-monolith/domain/user";
import { HealthController } from "./health.controller";

@Module({
  imports: [CoreModule, UserModule, ProductModule, OrderModule],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_PIPE,
      useClass: ZodValidationPipe,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule {}
