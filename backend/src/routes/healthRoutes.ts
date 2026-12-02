import { Router } from "express";
import type { Pool } from "pg";
import type { AppConfig } from "../config";

export function healthRoutes(pool: Pool, config: AppConfig): Router {
  const router = Router();

  router.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "del-aula-al-mercado-api",
      version: config.APP_VERSION,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString()
    });
  });

  router.get("/ready", async (_req, res) => {
    try {
      await pool.query("SELECT 1");
      res.json({ status: "ready", database: "up", timestamp: new Date().toISOString() });
    } catch {
      res.status(503).json({
        status: "not_ready",
        database: "down",
        timestamp: new Date().toISOString()
      });
    }
  });

  return router;
}
