import type { NextFunction, Request, Response } from "express";
import type { Pool } from "pg";
import client, { Counter, Gauge, Histogram, Registry } from "prom-client";

export const registry = new Registry();
client.collectDefaultMetrics({ register: registry, prefix: "nodejs_" });

export const httpRequestsTotal = new Counter({
  name: "http_requests_total",
  help: "Total de peticiones HTTP",
  labelNames: ["method", "route", "status"],
  registers: [registry]
});

export const httpRequestDuration = new Histogram({
  name: "http_request_duration_seconds",
  help: "Duración de las peticiones HTTP",
  labelNames: ["method", "route", "status"],
  buckets: [0.01, 0.025, 0.05, 0.1, 0.2, 0.4, 0.8, 1.5, 3, 5],
  registers: [registry]
});

export const businessMetrics = {
  loginsSucceeded: new Counter({
    name: "business_logins_succeeded_total",
    help: "Inicios de sesión exitosos",
    registers: [registry]
  }),
  loginsFailed: new Counter({
    name: "business_logins_failed_total",
    help: "Inicios de sesión fallidos",
    registers: [registry]
  }),
  projectsPublished: new Counter({
    name: "business_projects_published_total",
    help: "Proyectos publicados",
    registers: [registry]
  }),
  applicationsCreated: new Counter({
    name: "business_applications_created_total",
    help: "Postulaciones creadas",
    registers: [registry]
  }),
  applicationsAccepted: new Counter({
    name: "business_applications_accepted_total",
    help: "Postulaciones aceptadas",
    registers: [registry]
  }),
  evaluationsRegistered: new Counter({
    name: "business_evaluations_registered_total",
    help: "Evaluaciones registradas",
    registers: [registry]
  }),
  certificatesIssued: new Counter({
    name: "business_certificates_issued_total",
    help: "Certificados emitidos",
    registers: [registry]
  }),
  certificatesVerified: new Counter({
    name: "business_certificates_verified_total",
    help: "Certificados verificados públicamente",
    registers: [registry]
  }),
  certificatesRevoked: new Counter({
    name: "business_certificates_revoked_total",
    help: "Certificados revocados",
    registers: [registry]
  })
};

const dbPoolTotal = new Gauge({
  name: "db_pool_connections_total",
  help: "Conexiones totales del pool",
  registers: [registry]
});
const dbPoolIdle = new Gauge({
  name: "db_pool_connections_idle",
  help: "Conexiones inactivas del pool",
  registers: [registry]
});
const dbPoolWaiting = new Gauge({
  name: "db_pool_connections_waiting",
  help: "Solicitudes esperando una conexión",
  registers: [registry]
});

export function registerPoolMetrics(pool: Pool): void {
  const update = () => {
    dbPoolTotal.set(pool.totalCount);
    dbPoolIdle.set(pool.idleCount);
    dbPoolWaiting.set(pool.waitingCount);
  };
  update();
  const interval = setInterval(update, 5_000);
  interval.unref();
}

export function metricsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const startedAt = process.hrtime.bigint();
  res.on("finish", () => {
    const route = req.route?.path
      ? `${req.baseUrl}${req.route.path}`
      : req.path.startsWith("/api/")
        ? "unmatched"
        : req.path;
    const labels = {
      method: req.method,
      route,
      status: String(res.statusCode)
    };
    httpRequestsTotal.inc(labels);
    httpRequestDuration.observe(labels, Number(process.hrtime.bigint() - startedAt) / 1e9);
  });
  next();
}

export async function metricsHandler(_req: Request, res: Response): Promise<void> {
  res.setHeader("Content-Type", registry.contentType);
  res.end(await registry.metrics());
}
