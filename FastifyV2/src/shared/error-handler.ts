import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";

type PgLikeError = {
  code?: string;
  constraint?: string;
  cause?: PgLikeError;
};

function getPgErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const err = error as PgLikeError;
  return err.code ?? err.cause?.code;
}

export function createErrorHandler(nodeEnv: "development" | "production" | "test") {
  return (error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
    request.log.error(error);

    // Handle Fastify / Zod validation errors before generic statusCode check
    if (error.validation) {
      return reply.status(400).send({
        error: "Validation error",
        details: error.validation,
        statusCode: 400,
      });
    }

    // Map common PostgreSQL constraint/input errors
    const pgCode = getPgErrorCode(error);
    if (pgCode === "23505") {
      return reply.status(409).send({
        error: "Resource already exists",
        statusCode: 409,
      });
    }
    if (pgCode === "23503") {
      return reply.status(409).send({
        error: "Operation violates a foreign key constraint",
        statusCode: 409,
      });
    }
    if (pgCode === "22P02") {
      return reply.status(400).send({
        error: "Invalid input syntax",
        statusCode: 400,
      });
    }

    // Handle http-errors and explicit Fastify HTTP errors
    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.status(error.statusCode).send({
        error: error.message,
        statusCode: error.statusCode,
      });
    }

    // Default 5xx error response
    const statusCode = error.statusCode && error.statusCode >= 500 ? error.statusCode : 500;
    return reply.status(statusCode).send({
      error: nodeEnv === "production" ? "Internal Server Error" : error.message,
      statusCode,
    });
  };
}
