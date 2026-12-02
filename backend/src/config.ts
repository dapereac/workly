import { z } from "zod";

const boolFromEnv = z
  .union([z.boolean(), z.string()])
  .transform((value) => value === true || String(value).toLowerCase() === "true");

const configSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  RUN_MIGRATIONS: boolFromEnv.default(true),
  JWT_SECRET: z.string().min(16),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(7),
  CERT_SIGNING_MODE: z.enum(["hmac", "rsa"]).default("hmac"),
  CERT_SIGNING_SECRET: z.string().min(8).optional(),
  CERT_PRIVATE_KEY: z.string().optional(),
  CERT_PUBLIC_KEY: z.string().optional(),
  CERT_PUBLIC_BASE_URL: z.string().default("http://localhost:3000/verificar.html?codigo="),
  FRONTEND_DIR: z.string().default("../frontend"),
  GITHUB_VALIDATION: boolFromEnv.default(true),
  GITHUB_TOKEN: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default("Workly <no-reply@workly.local>"),
  CORS_ORIGIN: z.string().default("*"),
  RATE_LIMIT_DISABLED: boolFromEnv.default(false),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  BOOTSTRAP_TOKEN: z.string().min(8).optional(),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
  APP_VERSION: z.string().default("1.0.0")
});

export type AppConfig = z.infer<typeof configSchema>;

export function loadConfig(overrides: NodeJS.ProcessEnv = {}): AppConfig {
  const parsed = configSchema.safeParse({ ...process.env, ...overrides });
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    const sinEnv = parsed.error.issues.some((issue) => issue.path[0] === "DATABASE_URL");
    throw new Error(
      `Configuración inválida: ${details}` +
        (sinEnv ? ". ¿Creaste el archivo backend/.env? Copia .env.example con el nombre .env y pon tu DATABASE_URL." : "")
    );
  }

  const config = parsed.data;
  config.CERT_PRIVATE_KEY = config.CERT_PRIVATE_KEY?.replace(/\\n/g, "\n");
  config.CERT_PUBLIC_KEY = config.CERT_PUBLIC_KEY?.replace(/\\n/g, "\n");

  if (config.NODE_ENV === "production" && config.JWT_SECRET.includes("change-me")) {
    throw new Error("JWT_SECRET debe cambiarse en producción");
  }

  if (config.CERT_SIGNING_MODE === "hmac" && !config.CERT_SIGNING_SECRET) {
    throw new Error("CERT_SIGNING_SECRET es obligatorio cuando CERT_SIGNING_MODE=hmac");
  }
  if (config.CERT_SIGNING_MODE === "rsa" && (!config.CERT_PRIVATE_KEY || !config.CERT_PUBLIC_KEY)) {
    throw new Error("CERT_PRIVATE_KEY y CERT_PUBLIC_KEY son obligatorios cuando CERT_SIGNING_MODE=rsa");
  }

  return config;
}
