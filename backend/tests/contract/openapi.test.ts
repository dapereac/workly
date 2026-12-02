import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import listEndpoints from "express-list-endpoints";
import YAML from "yaml";
import { createApp } from "../../src/app";
import { loadConfig } from "../../src/config";
import { createPool } from "../../src/db/pool";

const spec = YAML.parse(
  readFileSync(path.join(process.cwd(), "openapi", "openapi.yaml"), "utf8")
);

const config = loadConfig({
  NODE_ENV: "test",
  DATABASE_URL: "postgres://unused:unused@localhost:5432/unused",
  JWT_SECRET: "test-jwt-secret-1234567890",
  CERT_SIGNING_MODE: "hmac",
  CERT_SIGNING_SECRET: "test-certificate-secret",
  RATE_LIMIT_DISABLED: "true",
  LOG_LEVEL: "silent",
  BOOTSTRAP_TOKEN: "test-bootstrap-token"
});
const pool = createPool(config.DATABASE_URL);
const app = createApp({ pool, config });

const HTTP_METHODS = ["get", "post", "put", "patch", "delete"];

function operations() {
  const result: Array<{
    path: string;
    method: string;
    operation: Record<string, unknown>;
  }> = [];
  for (const [routePath, item] of Object.entries(spec.paths ?? {})) {
    for (const method of HTTP_METHODS) {
      const operation = (item as Record<string, unknown>)[method];
      if (operation) {
        result.push({ path: routePath, method, operation: operation as Record<string, unknown> });
      }
    }
  }
  return result;
}

function resolveRef(reference: string) {
  return reference
    .slice(2)
    .split("/")
    .reduce<unknown>((current, key) => (current as Record<string, unknown> | undefined)?.[key], spec);
}

function collectRefs(value: unknown, refs: string[] = []): string[] {
  if (Array.isArray(value)) {
    value.forEach((item) => collectRefs(item, refs));
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (key === "$ref" && typeof child === "string") {
        refs.push(child);
      } else {
        collectRefs(child, refs);
      }
    }
  }
  return refs;
}

function normalizeExpressPath(routePath: string) {
  return routePath.replace(/:([A-Za-z0-9_]+)/g, "{$1}").replace(/\/$/, "") || "/";
}

afterAll(async () => {
  await pool.end();
});

describe("contrato OpenAPI", () => {
  it("es OpenAPI 3.1 con información y servidores", () => {
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.info?.title).toBeTruthy();
    expect(spec.info?.version).toBeTruthy();
    expect(Array.isArray(spec.servers)).toBe(true);
    expect(spec.servers.length).toBeGreaterThan(0);
  });

  it("tiene operationId único y documentación mínima por operación", () => {
    const ids = new Set<string>();
    const tags = new Set((spec.tags ?? []).map((tag: { name: string }) => tag.name));

    for (const { path: routePath, method, operation } of operations()) {
      expect(routePath.startsWith("/"), `${method} ${routePath}`).toBe(true);
      expect(operation.operationId, `${method} ${routePath}`).toBeTruthy();
      expect(ids.has(operation.operationId as string)).toBe(false);
      ids.add(operation.operationId as string);
      expect(operation.summary, `${method} ${routePath}`).toBeTruthy();
      expect(Array.isArray(operation.tags), `${method} ${routePath}`).toBe(true);
      for (const tag of operation.tags as string[]) {
        expect(tags.has(tag), `tag ${tag}`).toBe(true);
      }

      const responses = operation.responses as Record<string, unknown>;
      expect(
        Object.keys(responses).some((code) => code.startsWith("2")),
        `${method} ${routePath} sin respuesta 2xx`
      ).toBe(true);

      const security = (operation.security ?? spec.security ?? []) as Array<
        Record<string, string[]>
      >;
      for (const entry of security) {
        for (const scheme of Object.keys(entry)) {
          expect(spec.components.securitySchemes[scheme], `security ${scheme}`).toBeTruthy();
        }
      }
    }
  });

  it("resuelve todas las referencias internas", () => {
    for (const reference of collectRefs(spec)) {
      if (!reference.startsWith("#/")) continue;
      expect(resolveRef(reference), `referencia rota: ${reference}`).toBeTruthy();
    }
  });

  it("documenta todos los endpoints de Express y no inventa rutas", () => {
    const endpoints = listEndpoints(app)
      .filter(
        (endpoint) =>
          !endpoint.path.startsWith("/docs") &&
          endpoint.path !== "/openapi.json"
      )
      .flatMap((endpoint) =>
        endpoint.methods.map((method) => ({
          method: method.toLowerCase(),
          path: normalizeExpressPath(endpoint.path)
        }))
      )
      .filter((endpoint) => HTTP_METHODS.includes(endpoint.method));

    const documented = new Set(
      operations().map(({ path: routePath, method }) => `${method} ${routePath}`)
    );
    const implemented = new Set(endpoints.map(({ method, path: routePath }) => `${method} ${routePath}`));

    const missingDocs = [...implemented].filter((route) => !documented.has(route));
    const missingImplementation = [...documented].filter((route) => !implemented.has(route));

    expect(missingDocs, `Rutas sin documentar: ${missingDocs.join(", ")}`).toEqual([]);
    expect(
      missingImplementation,
      `Rutas documentadas sin implementación: ${missingImplementation.join(", ")}`
    ).toEqual([]);
  });

  it("incluye ejemplos en cuerpos y parámetros de ruta", () => {
    for (const { path: routePath, method, operation } of operations()) {
      const requestBody = operation.requestBody as
        | {
            content?: Record<string, { example?: unknown; examples?: Record<string, unknown> }>;
          }
        | undefined;
      if (requestBody?.content?.["application/json"]) {
        const media = requestBody.content["application/json"];
        expect(
          media.example !== undefined || media.examples !== undefined,
          `${method} ${routePath} sin ejemplo de requestBody`
        ).toBe(true);
      }

      const parameters = [
        ...((spec.paths[routePath].parameters ?? []) as Array<Record<string, unknown>>),
        ...((operation.parameters ?? []) as Array<Record<string, unknown>>)
      ];
      for (const parameter of parameters) {
        const resolved = parameter.$ref
          ? (resolveRef(parameter.$ref as string) as Record<string, unknown>)
          : parameter;
        if (resolved.in === "path") {
          const schema = resolved.schema as { example?: unknown };
          expect(schema?.example, `Parámetro sin ejemplo en ${method} ${routePath}`).toBeTruthy();
        }
      }
    }
  });

  it("genera un curl por cada operación del contrato", () => {
    const curls = readFileSync(path.join(process.cwd(), "curls.sh"), "utf8");
    const curlCount = (curls.match(/^curl -sS /gm) ?? []).length;
    expect(curlCount).toBe(operations().length);
    for (const { operation } of operations()) {
      expect(curls).toContain(`# ${operation.operationId} —`);
    }
  });
});
