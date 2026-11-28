import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import compress from "@fastify/compress";
import { config, resolveCorsOrigin } from "./config";
import { db, pool } from "./db";
import { registerRoutes } from "./app.simple";
import { createErrorHandler } from "./shared/error-handler";

const fastify = Fastify({
  logger: {
    level: config.NODE_ENV === "production" ? "info" : "debug",
  },
});

// Decorate fastify with db
fastify.decorate("db", db);

// Drain PostgreSQL connection pool cleanly on server close
fastify.addHook("onClose", async () => {
  await pool.end();
});

async function start() {
  try {
    // Register plugins
    await fastify.register(cors, {
      origin: resolveCorsOrigin(),
      credentials: true,
    });
    await fastify.register(helmet, {
      contentSecurityPolicy: config.NODE_ENV === "production" ? undefined : false,
    });
    await fastify.register(compress);

    // Global error handler
    fastify.setErrorHandler(createErrorHandler(config.NODE_ENV));

    // Register routes
    await registerRoutes(fastify);

    // Start server
    await fastify.listen({ port: config.PORT, host: config.HOST });

    console.log(`
🚀 Server running at http://${config.HOST}:${config.PORT}
📚 Environment: ${config.NODE_ENV}
    `);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

// Graceful shutdown
let isShuttingDown = false;
["SIGINT", "SIGTERM"].forEach((signal) => {
  process.on(signal, () => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    void (async () => {
      try {
        await fastify.close();
        process.exit(0);
      } catch (err) {
        fastify.log.error(err);
        process.exit(1);
      }
    })();
  });
});

void start();
