import { Injectable } from "@nestjs/common";
import { z } from "zod";

const configSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default("0.0.0.0"),
  DATABASE_URL: z.url(),
  CORS_ORIGIN: z.string().optional(),
});

type Config = z.infer<typeof configSchema>;

@Injectable()
export class ConfigService {
  private readonly config: Config;

  constructor() {
    this.config = configSchema.parse(process.env);
  }

  get nodeEnv() {
    return this.config.NODE_ENV;
  }

  get port() {
    return this.config.PORT;
  }

  get host() {
    return this.config.HOST;
  }

  get databaseUrl() {
    return this.config.DATABASE_URL;
  }

  get corsOrigin(): boolean | string | string[] {
    if (!this.config.CORS_ORIGIN) {
      return !this.isProduction;
    }

    const origins = this.config.CORS_ORIGIN.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean);

    if (origins.length === 0) return !this.isProduction;
    if (origins.length === 1) return origins[0];
    return origins;
  }

  get isDevelopment() {
    return this.config.NODE_ENV === "development";
  }

  get isProduction() {
    return this.config.NODE_ENV === "production";
  }

  get isTest() {
    return this.config.NODE_ENV === "test";
  }
}
