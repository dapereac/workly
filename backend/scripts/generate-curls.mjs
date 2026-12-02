#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import YAML from "yaml";

const root = process.cwd();
const specPath = path.join(root, "openapi", "openapi.yaml");
const outputPath = path.join(root, "curls.sh");
const spec = YAML.parse(readFileSync(specPath, "utf8"));

const METHODS = ["get", "post", "put", "patch", "delete"];
const PATH_VARIABLES = {
  projectId: "PROJECT_ID",
  applicationId: "APPLICATION_ID",
  milestoneId: "MILESTONE_ID",
  certificateId: "CERTIFICATE_ID",
  qrCode: "QR_CODE",
  organizationId: "ORGANIZATION_ID"
};

const variables = new Map();
for (const parameter of Object.values(spec.components?.parameters ?? {})) {
  if (parameter?.in === "path" && parameter?.schema?.example) {
    const variable =
      PATH_VARIABLES[parameter.name] ??
      parameter.name.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase();
    variables.set(variable, String(parameter.schema.example));
  }
}

function resolveRef(reference) {
  if (!reference?.startsWith("#/")) return reference;
  return reference
    .slice(2)
    .split("/")
    .reduce((current, key) => current?.[key], spec);
}

function resolveParameters(parameters) {
  return (parameters ?? []).map((parameter) =>
    parameter?.$ref ? resolveRef(parameter.$ref) : parameter
  );
}

function firstExample(mediaType) {
  const examples = mediaType?.examples;
  if (examples && typeof examples === "object") {
    const first = Object.values(examples)[0];
    if (first && typeof first === "object" && "value" in first) {
      return first.value;
    }
    return first;
  }
  if (mediaType?.example !== undefined) return mediaType.example;
  return mediaType?.schema?.example;
}

function shellSingleQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

const lines = [];
lines.push("#!/usr/bin/env bash");
lines.push("# Archivo generado desde openapi/openapi.yaml. No editar a mano.");
lines.push("# Uso:");
lines.push('#   export BASE_URL="http://localhost:3000"');
lines.push('#   export TOKEN="<accessToken>"');
lines.push('#   export BOOTSTRAP_TOKEN="<token>"');
lines.push("#   Los IDs se pueden obtener de las respuestas de los endpoints de creación.");
lines.push("set -euo pipefail");
lines.push("");
lines.push('BASE_URL="${BASE_URL:-http://localhost:3000}"');
lines.push('TOKEN="${TOKEN:-}"');
lines.push('BOOTSTRAP_TOKEN="${BOOTSTRAP_TOKEN:-}"');
for (const [name, value] of variables) {
  lines.push(`${name}="\${${name}:-${value}}"`);
}
lines.push("");

let count = 0;
const seenOperationIds = new Set();

for (const [routePath, pathItem] of Object.entries(spec.paths ?? {})) {
  for (const method of METHODS) {
    const operation = pathItem?.[method];
    if (!operation) continue;

    count += 1;
    const operationId = operation.operationId ?? `${method}_${routePath}`;
    if (seenOperationIds.has(operationId)) {
      throw new Error(`operationId duplicado: ${operationId}`);
    }
    seenOperationIds.add(operationId);

    const parameters = [
      ...resolveParameters(pathItem.parameters),
      ...resolveParameters(operation.parameters)
    ];
    let urlPath = routePath;
    for (const parameter of parameters) {
      if (parameter?.in === "path") {
        const variable =
          PATH_VARIABLES[parameter.name] ??
          parameter.name.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase();
        urlPath = urlPath.replace(`{${parameter.name}}`, `\${${variable}}`);
      }
    }

    const query = [];
    for (const parameter of parameters) {
      if (parameter?.in !== "query" || parameter?.$ref) continue;
      const example = parameter?.schema?.example;
      if (example !== undefined) {
        query.push(
          `${encodeURIComponent(parameter.name)}=${encodeURIComponent(String(example))}`
        );
      }
    }
    const url = `${urlPath}${query.length ? `?${query.join("&")}` : ""}`;

    const security = operation.security ?? spec.security ?? [];
    const requiresBearer = security.some((entry) => "bearerAuth" in entry);
    const requiresBootstrap = security.some((entry) => "bootstrapAuth" in entry);

    const headers = ['-H "Accept: application/json"'];
    if (requiresBearer) headers.push('-H "Authorization: Bearer $TOKEN"');
    if (requiresBootstrap) headers.push('-H "X-Bootstrap-Token: $BOOTSTRAP_TOKEN"');

    let body;
    const mediaType = operation.requestBody?.content?.["application/json"];
    if (mediaType) {
      const example = firstExample(mediaType) ?? {};
      body = JSON.stringify(example, null, 2);
      headers.push('-H "Content-Type: application/json"');
    }

    lines.push(`# ${operationId} — ${method.toUpperCase()} ${routePath}`);
    if (operation.summary) lines.push(`# ${operation.summary}`);
    lines.push(
      `curl -sS -X ${method.toUpperCase()} "$BASE_URL${url}" \\`
    );
    for (const header of headers) {
      lines.push(`  ${header} \\`);
    }
    if (body !== undefined) {
      lines.push(`  -d ${shellSingleQuote(body)}`);
    } else {
      lines[lines.length - 1] = lines[lines.length - 1].replace(/ \\$/, "");
    }
    lines.push("");
  }
}

lines.push(`# Total de operaciones: ${count}`);
writeFileSync(outputPath, lines.join("\n"), "utf8");
console.log(`Generado ${outputPath} con ${count} curls (${seenOperationIds.size} operationIds).`);
