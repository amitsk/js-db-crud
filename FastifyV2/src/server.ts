import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import compress from "@fastify/compress";
import { config, resolveCorsOrigin } from "./config/index";
import { pool } from "./db/index";
import { registerPlugins, registerRoutes } from "./app";
import { createErrorHandler } from "./shared/error-handler";

// Create Fastify instance
const fastify = Fastify({
  logger: {
    level: config.NODE_ENV === "production" ? "info" : "debug",
    transport:
      config.NODE_ENV === "development"
        ? {
            target: "pino-pretty",
            options: {
              translateTime: "HH:MM:ss Z",
              ignore: "pid,hostname",
            },
          }
        : undefined,
  },
});

// Drain PostgreSQL connection pool cleanly on server close
fastify.addHook("onClose", async () => {
  await pool.end();
});

// Register global plugins
async function setupServer() {
  try {
    // CORS
    await fastify.register(cors, {
      origin: resolveCorsOrigin(),
      credentials: true,
    });

    // Security headers
    await fastify.register(helmet, {
      contentSecurityPolicy: config.NODE_ENV === "production" ? undefined : false,
    });

    // Compression
    await fastify.register(compress, {
      global: true,
      encodings: ["gzip", "deflate"],
    });

    // Global error handler
    fastify.setErrorHandler(createErrorHandler(config.NODE_ENV));

    // Register custom plugins (Drizzle, etc.)
    await registerPlugins(fastify);

    // Register all routes
    await registerRoutes(fastify);

    // Start server
    await fastify.listen({
      port: config.PORT,
      host: config.HOST,
    });

    console.log(`
╔═══════════════════════════════════════════════╗
║  🚀 FastifyV2 Server Running                  ║
║  📡 http://${config.HOST}:${config.PORT}                    ║
║  🌍 Environment: ${config.NODE_ENV.padEnd(28)} ║
║  ⚡ Ready to handle requests!                 ║
╚═══════════════════════════════════════════════╝
    `);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

// Handle shutdown gracefully
let isShuttingDown = false;
const signals = ["SIGINT", "SIGTERM"];
signals.forEach((signal) => {
  process.on(signal, () => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    void (async () => {
      try {
        console.log(`\n${signal} received, closing server gracefully...`);
        await fastify.close();
        process.exit(0);
      } catch (err) {
        fastify.log.error(err);
        process.exit(1);
      }
    })();
  });
});

// Start the server
void setupServer();
