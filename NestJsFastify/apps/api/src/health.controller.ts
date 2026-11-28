import { Controller, Get } from "@nestjs/common";

@Controller()
export class HealthController {
  @Get()
  getHealth() {
    return {
      status: "ok",
      message: "NestJS + Fastify + Drizzle ORM API",
      timestamp: new Date().toISOString(),
    };
  }
}
