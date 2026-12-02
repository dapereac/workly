import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import type { Express } from "express";
import type { Pool } from "pg";
import request from "supertest";
import { createApp } from "../../src/app";
import { loadConfig, type AppConfig } from "../../src/config";
import { runMigrations } from "../../src/db/migrate";
import { createPool } from "../../src/db/pool";
import { buildServices, type Services } from "../../src/services";

export interface TestContext {
  container: StartedPostgreSqlContainer | null;
  pool: Pool;
  config: AppConfig;
  app: Express;
  services: Services;
}

export async function startTestContext(): Promise<TestContext> {
  const container = process.env.TEST_DATABASE_URL
    ? null
    : await new PostgreSqlContainer("postgres:16-alpine")
        .withDatabase("del_aula_test")
        .withUsername("test")
        .withPassword("test")
        .start();

  const config = loadConfig({
    NODE_ENV: "test",
    DATABASE_URL: container ? container.getConnectionUri() : process.env.TEST_DATABASE_URL,
    JWT_SECRET: "test-jwt-secret-1234567890",
    ACCESS_TOKEN_TTL: "15m",
    REFRESH_TOKEN_DAYS: "7",
    CERT_SIGNING_MODE: "hmac",
    CERT_SIGNING_SECRET: "test-certificate-secret",
    CERT_PUBLIC_BASE_URL: "http://localhost:3000/api/v1/certificates/verify",
    RATE_LIMIT_DISABLED: "true",
    LOG_LEVEL: "silent",
    BOOTSTRAP_TOKEN: "test-bootstrap-token",
    RUN_MIGRATIONS: "false",
    GITHUB_VALIDATION: "false"
  });

  const pool = createPool(config.DATABASE_URL);
  await runMigrations(pool);
  const services = buildServices(pool, config);
  const app = createApp({ pool, config, services });

  return { container, pool, config, app, services };
}

export async function stopTestContext(context: TestContext): Promise<void> {
  await context.pool.end();
  await context.container?.stop();
}

export async function resetDatabase(pool: Pool): Promise<void> {
  await pool.query(`
    TRUNCATE TABLE
      experience_ratings,
      audit_log,
      notifications,
      refresh_tokens,
      certificates,
      evaluations,
      applications,
      milestones,
      projects,
      recruiter_profiles,
      organization_profiles,
      student_profiles,
      users
    RESTART IDENTITY CASCADE
  `);
}

export interface AuthData {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
  accessToken: string;
  refreshToken: string;
}

async function expectStatus(response: request.Response, statuses: number | number[]) {
  const allowed = Array.isArray(statuses) ? statuses : [statuses];
  if (!allowed.includes(response.status)) {
    throw new Error(
      `Estado inesperado ${response.status}. Cuerpo: ${JSON.stringify(response.body)}`
    );
  }
}

export const ADMIN = {
  name: "Administrador de Pruebas",
  email: "admin@test.local",
  password: "Admin1234!"
};

export const STUDENT = {
  name: "Ana María Restrepo",
  email: "ana.restrepo@udea.edu.co",
  password: "Estudiante123!",
  university: "Universidad de Antioquia",
  career: "Ingeniería de Sistemas",
  semester: 8,
  skills: ["React", "Node.js", "PostgreSQL", "Git"]
};

export const ORGANIZATION = {
  name: "Fundación Semilla Digital",
  email: "contacto@fundacionsemilla.org",
  password: "Organizacion123!",
  nit: "900123456-7",
  sector: "Educación",
  organizationType: "Fundación"
};

export const RECRUITER = {
  name: "Carlos Gómez",
  email: "carlos.gomez@techcolombia.co",
  password: "Reclutador123!",
  company: "Tech Colombia",
  position: "Líder de selección"
};

export async function bootstrapAdmin(app: Express): Promise<AuthData> {
  const response = await request(app)
    .post("/api/v1/auth/bootstrap-admin")
    .set("X-Bootstrap-Token", "test-bootstrap-token")
    .send(ADMIN);
  await expectStatus(response, 201);
  return response.body.data as AuthData;
}

export async function registerStudent(
  app: Express,
  overrides: Partial<typeof STUDENT> = {}
): Promise<AuthData> {
  const response = await request(app)
    .post("/api/v1/auth/register/student")
    .send({ ...STUDENT, ...overrides });
  await expectStatus(response, 201);
  return response.body.data as AuthData;
}

export async function registerOrganization(
  app: Express,
  overrides: Partial<typeof ORGANIZATION> = {}
): Promise<AuthData> {
  const response = await request(app)
    .post("/api/v1/auth/register/organization")
    .send({ ...ORGANIZATION, ...overrides });
  await expectStatus(response, 201);
  return response.body.data as AuthData;
}

export async function registerRecruiter(
  app: Express,
  overrides: Partial<typeof RECRUITER> = {}
): Promise<AuthData> {
  const response = await request(app)
    .post("/api/v1/auth/register/recruiter")
    .send({ ...RECRUITER, ...overrides });
  await expectStatus(response, 201);
  return response.body.data as AuthData;
}

export async function verifyOrganization(
  app: Express,
  adminToken: string,
  organizationId: string
) {
  const response = await request(app)
    .patch(`/api/v1/admin/organizations/${organizationId}/verify`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ status: "Verificado" });
  await expectStatus(response, 200);
  return response.body.data;
}

export async function verifyRecruiter(app: Express, adminToken: string, recruiterId: string) {
  const response = await request(app)
    .patch(`/api/v1/admin/recruiters/${recruiterId}/verify`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ status: "Verificado" });
  await expectStatus(response, 200);
  return response.body.data;
}

export const PROJECT_INPUT = {
  title: "Automatización de inventario para fundación",
  description:
    "Digitalizar el control de inventario y donaciones de la fundación con una aplicación web.",
  technologies: ["React", "Node.js", "PostgreSQL", "Docker"],
  startDate: "2030-01-10",
  endDate: "2030-06-30",
  milestones: [
    { description: "Modelo de datos y API de inventario", dueDate: "2030-02-15" },
    { description: "Panel web de inventario y reportes", dueDate: "2030-05-30" }
  ]
};

export async function createProject(
  app: Express,
  organizationToken: string,
  overrides: Partial<typeof PROJECT_INPUT> = {}
) {
  const response = await request(app)
    .post("/api/v1/projects")
    .set("Authorization", `Bearer ${organizationToken}`)
    .send({ ...PROJECT_INPUT, ...overrides });
  await expectStatus(response, 201);
  return response.body.data;
}

export async function publishProject(
  app: Express,
  organizationToken: string,
  projectId: string
) {
  const response = await request(app)
    .patch(`/api/v1/projects/${projectId}/publish`)
    .set("Authorization", `Bearer ${organizationToken}`);
  await expectStatus(response, 200);
  return response.body.data;
}

export async function applyToProject(
  app: Express,
  studentToken: string,
  projectId: string,
  message = "Me interesa aportar al módulo de inventario con React y Node.js. Tengo disponibilidad de 12 horas semanales."
) {
  const response = await request(app)
    .post(`/api/v1/projects/${projectId}/applications`)
    .set("Authorization", `Bearer ${studentToken}`)
    .send({ message });
  await expectStatus(response, 201);
  return response.body.data;
}

export async function acceptApplication(
  app: Express,
  organizationToken: string,
  applicationId: string
) {
  const response = await request(app)
    .patch(`/api/v1/applications/${applicationId}/accept`)
    .set("Authorization", `Bearer ${organizationToken}`);
  await expectStatus(response, 200);
  return response.body.data;
}

export async function completeMilestone(
  app: Express,
  studentToken: string,
  milestoneId: string,
  evidenceUrl = "https://github.com/fundacion-semilla/inventario/pull/12"
) {
  const response = await request(app)
    .patch(`/api/v1/milestones/${milestoneId}/complete`)
    .set("Authorization", `Bearer ${studentToken}`)
    .send({ evidenceUrl });
  await expectStatus(response, 200);
  return response.body.data;
}

export async function completeAllMilestones(
  app: Express,
  studentToken: string,
  projectId: string
) {
  const response = await request(app)
    .get(`/api/v1/projects/${projectId}/milestones`)
    .set("Authorization", `Bearer ${studentToken}`);
  await expectStatus(response, 200);
  const milestones = response.body.data as Array<{ id: string; status: string }>;
  for (const milestone of milestones) {
    if (milestone.status !== "Completado") {
      await completeMilestone(app, studentToken, milestone.id);
    }
  }
  return milestones;
}

export const EVALUATION_INPUT = {
  score: 5,
  comment:
    "Cumplió todos los hitos con calidad, buena comunicación y documentación impecable.",
  role: "Desarrolladora Full Stack",
  repositoryUrl: "https://github.com/fundacion-semilla/inventario",
  deploymentUrl: "https://inventario.fundacionsemilla.org",
  experienceMonths: 4
};

export async function evaluateProject(
  app: Express,
  organizationToken: string,
  projectId: string,
  overrides: Partial<typeof EVALUATION_INPUT> = {}
) {
  const response = await request(app)
    .post(`/api/v1/projects/${projectId}/evaluation`)
    .set("Authorization", `Bearer ${organizationToken}`)
    .send({ ...EVALUATION_INPUT, ...overrides });
  await expectStatus(response, [200, 201]);
  return response.body.data;
}

export async function fullCompletedScenario(app: Express) {
  const admin = await bootstrapAdmin(app);
  const organization = await registerOrganization(app);
  await verifyOrganization(app, admin.accessToken, organization.user.id);
  const project = await createProject(app, organization.accessToken);
  await publishProject(app, organization.accessToken, project.id);
  const student = await registerStudent(app);
  const application = await applyToProject(app, student.accessToken, project.id);
  await acceptApplication(app, organization.accessToken, application.id);
  await completeAllMilestones(app, student.accessToken, project.id);
  const evaluation = await evaluateProject(app, organization.accessToken, project.id);
  return { admin, organization, project, student, application, evaluation };
}

export { expectStatus };
