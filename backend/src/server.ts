import "dotenv/config";
import type { Server } from "node:http";
import { createApp } from "./app";
import { loadConfig } from "./config";
import { createPool } from "./db/pool";
import { runMigrations } from "./db/migrate";
import { buildServices } from "./services";
import { createLogger } from "./logger";

async function main() {
  const config = loadConfig();
  const logger = createLogger(config.LOG_LEVEL);
  const pool = createPool(config.DATABASE_URL);

  if (config.RUN_MIGRATIONS) {
    const applied = await runMigrations(pool);
    logger.info({ applied }, "Migraciones verificadas");
  }

  const services = buildServices(pool, config);
  await services.auth.ensureAdmin();

  const app = createApp({ pool, config, services });
  const server: Server = app.listen(config.PORT, () => {
    logger.info(
      { port: config.PORT, env: config.NODE_ENV },
      "API Del Aula al Mercado escuchando"
    );
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "Cerrando servidor");
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
