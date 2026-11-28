import "reflect-metadata";
import "dotenv/config";
import compress from "@fastify/compress";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { ConfigService } from "@nestjs-fastify-monolith/core";
import { AppModule } from "./app.module";

async function bootstrap() {
  const logger = new Logger("Bootstrap");

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ logger: true }),
  );

  const config = app.get(ConfigService);

  await app.register(cors, {
    origin: config.corsOrigin,
    credentials: true,
  });

  await app.register(helmet, {
    contentSecurityPolicy: config.isProduction ? undefined : false,
  });

  await app.register(compress);

  // Ensures OnModuleDestroy (e.g. DatabaseService pool.end()) runs on SIGINT/SIGTERM
  app.enableShutdownHooks();

  await app.listen(config.port, config.host);
  logger.log(`Server running at http://${config.host}:${config.port} (${config.nodeEnv})`);
}

void bootstrap();
