import { config as dotenvConfig } from "dotenv";
import { z } from "zod";

dotenvConfig({ path: ".env.local" });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.url(),
  PORT: z.string().transform(Number).pipe(z.number().int().positive()).default(3000),
  HOST: z.string().default("0.0.0.0"),
  CORS_ORIGIN: z.string().optional(),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error("❌ Invalid environment variables:", z.treeifyError(parsedEnv.error));
  throw new Error("Invalid environment variables");
}

export const config = parsedEnv.data;

export function resolveCorsOrigin(
  nodeEnv: typeof config.NODE_ENV = config.NODE_ENV,
  corsOrigin: string | undefined = config.CORS_ORIGIN,
): boolean | string | string[] {
  if (!corsOrigin) {
    return nodeEnv !== "production";
  }

  const origins = corsOrigin
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (origins.length === 0) return nodeEnv !== "production";
  if (origins.length === 1) return origins[0];
  return origins;
}
