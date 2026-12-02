import { readFileSync } from "node:fs";
import path from "node:path";
import cors from "cors";
import express, { type Express } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import pinoHttp from "pino-http";
import swaggerUi from "swagger-ui-express";
import YAML from "yaml";
import type { Pool } from "pg";
import type { AppConfig } from "./config";
import { createLogger } from "./logger";
import { metricsHandler, metricsMiddleware, registerPoolMetrics } from "./metrics";
import { errorHandler, notFound } from "./middleware/errorHandler";
import { requestId } from "./middleware/requestId";
import { createApiRouter } from "./routes";
import { healthRoutes } from "./routes/healthRoutes";
import { buildServices, type Services } from "./services";
import { asyncHandler } from "./utils/http";

export interface AppDependencies {
  pool: Pool;
  config: AppConfig;
  services?: Services;
}

export function createApp({ pool, config, services: providedServices }: AppDependencies): Express {
  const logger = createLogger(config.LOG_LEVEL);
  const services = providedServices ?? buildServices(pool, config);
  const app = express();
  registerPoolMetrics(pool);

  app.set("trust proxy", 1);
  // Patrón GoF Chain of Responsibility: cada middleware atiende la petición y la pasa al siguiente con next()
  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (req as express.Request).id,
      autoLogging: { ignore: (req) => !(req.url ?? "").startsWith("/api") },
      customLogLevel: (_req, res, error) => {
        if (error || res.statusCode >= 500) return "error";
        if (res.statusCode >= 400) return "warn";
        return "info";
      }
    })
  );
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" }
    })
  );
  app.use(
    cors({
      origin: config.CORS_ORIGIN === "*" ? true : config.CORS_ORIGIN.split(","),
      credentials: true
    })
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(metricsMiddleware);

  const limitMessage = {
    error: { code: "RATE_LIMITED", message: "Demasiadas solicitudes. Espera un minuto e intenta de nuevo." }
  };
  const apiLimiter = rateLimit({
    windowMs: 60_000,
    limit: 600,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: limitMessage,
    skip: () => config.RATE_LIMIT_DISABLED
  });
  const authLimiter = rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: limitMessage,
    skip: (req) => config.RATE_LIMIT_DISABLED || req.method === "GET"
  });
  app.use("/api", apiLimiter);
  app.use("/api/v1/auth", authLimiter);

  app.use(healthRoutes(pool, config));
  app.get("/metrics", asyncHandler(metricsHandler));
  app.use("/api/v1", createApiRouter({ config, services }));

  try {
    const specPath = path.join(process.cwd(), "openapi", "openapi.yaml");
    const spec = YAML.parse(readFileSync(specPath, "utf8"));
    app.get("/openapi.json", (_req, res) => res.json(spec));
    app.use(
      "/docs",
      swaggerUi.serve,
      swaggerUi.setup(spec, {
        customSiteTitle: "Del Aula al Mercado API",
        swaggerOptions: { persistAuthorization: true }
      })
    );
  } catch (error) {
    logger.warn({ err: error }, "No se pudo cargar openapi.yaml; /docs deshabilitado");
  }

  app.use(express.static(path.resolve(process.cwd(), config.FRONTEND_DIR)));

  app.use(notFound);
  app.use(errorHandler(logger));

  return app;
}
