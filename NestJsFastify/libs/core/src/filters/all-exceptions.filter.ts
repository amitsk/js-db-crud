import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import type { FastifyReply } from "fastify";
import { ZodValidationException } from "nestjs-zod";

type PgLikeError = {
  code?: string;
  cause?: PgLikeError;
};

function getPgErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  const err = error as PgLikeError;
  return err.code ?? err.cause?.code;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const reply = host.switchToHttp().getResponse<FastifyReply>();

    // 1. Zod validation errors from nestjs-zod
    if (exception instanceof ZodValidationException) {
      const zodError = exception.getZodError();
      const issues =
        zodError && typeof zodError === "object" && "issues" in zodError
          ? (zodError as { issues: unknown[] }).issues
          : undefined;
      return reply.status(HttpStatus.BAD_REQUEST).send({
        statusCode: HttpStatus.BAD_REQUEST,
        error: "Validation error",
        details: issues,
      });
    }

    // 2. Standard NestJS HttpExceptions (NotFoundException, ConflictException, etc.)
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();
      const message =
        typeof response === "string"
          ? response
          : ((response as { message?: string | string[] }).message ?? exception.message);

      return reply.status(status).send({
        statusCode: status,
        error: message,
      });
    }

    // 3. Common PostgreSQL constraint / input errors (Drizzle wraps pg errors in `cause`)
    const pgCode = getPgErrorCode(exception);
    if (pgCode === "23505") {
      return reply.status(HttpStatus.CONFLICT).send({
        statusCode: HttpStatus.CONFLICT,
        error: "Resource already exists",
      });
    }
    if (pgCode === "23503") {
      return reply.status(HttpStatus.CONFLICT).send({
        statusCode: HttpStatus.CONFLICT,
        error: "Operation violates a foreign key constraint",
      });
    }
    if (pgCode === "22P02") {
      return reply.status(HttpStatus.BAD_REQUEST).send({
        statusCode: HttpStatus.BAD_REQUEST,
        error: "Invalid input syntax",
      });
    }

    // 4. Unexpected server errors
    this.logger.error(
      "Unhandled exception",
      exception instanceof Error ? exception.stack : String(exception),
    );
    return reply.status(HttpStatus.INTERNAL_SERVER_ERROR).send({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: "Internal Server Error",
    });
  }
}
