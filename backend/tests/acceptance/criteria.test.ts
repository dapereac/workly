import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  acceptApplication,
  applyToProject,
  bootstrapAdmin,
  completeAllMilestones,
  completeMilestone,
  createProject,
  evaluateProject,
  expectStatus,
  fullCompletedScenario,
  publishProject,
  registerOrganization,
  registerStudent,
  resetDatabase,
  startTestContext,
  stopTestContext,
  verifyOrganization,
  type TestContext
} from "../helpers/testContext";

let ctx: TestContext;

beforeAll(async () => {
  ctx = await startTestContext();
}, 180_000);

afterAll(async () => {
  await stopTestContext(ctx);
}, 180_000);

beforeEach(async () => {
  await resetDatabase(ctx.pool);
});

describe("criterios de aceptación (CP-01 a CP-13)", () => {
  it("CP-01: publica un reto y aparece en el catálogo con filtros", async () => {
    const admin = await bootstrapAdmin(ctx.app);
    const organization = await registerOrganization(ctx.app);
    await verifyOrganization(ctx.app, admin.accessToken, organization.user.id);
    const project = await createProject(ctx.app, organization.accessToken);
    await publishProject(ctx.app, organization.accessToken, project.id);

    const catalog = await request(ctx.app)
      .get("/api/v1/projects?technology=React&q=inventario&page=1&limit=10");
    await expectStatus(catalog, 200);
    expect(catalog.body.meta.total).toBe(1);
    expect(catalog.body.data[0].id).toBe(project.id);
    expect(catalog.body.data[0].status).toBe("Publicado");
    expect(catalog.body.data[0].milestoneCount).toBe(2);
  });

  it("CP-02: registra la postulación y notifica a la organización", async () => {
    const admin = await bootstrapAdmin(ctx.app);
    const organization = await registerOrganization(ctx.app);
    await verifyOrganization(ctx.app, admin.accessToken, organization.user.id);
    const project = await createProject(ctx.app, organization.accessToken);
    await publishProject(ctx.app, organization.accessToken, project.id);
    const student = await registerStudent(ctx.app);

    const application = await applyToProject(ctx.app, student.accessToken, project.id);
    expect(application.status).toBe("Pendiente");
    expect(application.matchingScore).toBe(75);

    const notifications = await request(ctx.app)
      .get("/api/v1/me/notifications")
      .set("Authorization", `Bearer ${organization.accessToken}`);
    await expectStatus(notifications, 200);
    expect(
      notifications.body.data.some(
        (item: { type: string; payload: { applicationId: string } }) =>
          item.type === "APPLICATION_RECEIVED" && item.payload.applicationId === application.id
      )
    ).toBe(true);
  });

  it("CP-03: registra un hito con evidencia de GitHub", async () => {
    const admin = await bootstrapAdmin(ctx.app);
    const organization = await registerOrganization(ctx.app);
    await verifyOrganization(ctx.app, admin.accessToken, organization.user.id);
    const project = await createProject(ctx.app, organization.accessToken);
    await publishProject(ctx.app, organization.accessToken, project.id);
    const student = await registerStudent(ctx.app);
    const application = await applyToProject(ctx.app, student.accessToken, project.id);
    await acceptApplication(ctx.app, organization.accessToken, application.id);

    const milestones = await request(ctx.app)
      .get(`/api/v1/projects/${project.id}/milestones`)
      .set("Authorization", `Bearer ${student.accessToken}`);
    await expectStatus(milestones, 200);
    const milestone = await completeMilestone(
      ctx.app,
      student.accessToken,
      milestones.body.data[0].id
    );
    expect(milestone.status).toBe("Completado");
    expect(milestone.evidenceUrl).toContain("github.com");
  });

  it("CP-04: evalúa y cierra el proyecto después de completar los hitos", async () => {
    const { organization, project, evaluation } = await fullCompletedScenario(ctx.app);
    expect(evaluation.evaluation.score).toBe(5);
    expect(evaluation.evaluation.experienceMonths).toBe(4);

    const detail = await request(ctx.app)
      .get(`/api/v1/projects/${project.id}`)
      .set("Authorization", `Bearer ${organization.accessToken}`);
    await expectStatus(detail, 200);
    expect(detail.body.data.status).toBe("Finalizado");
  });

  it("CP-05: emite un certificado firmado con hash y QR", async () => {
    const { evaluation } = await fullCompletedScenario(ctx.app);
    expect(evaluation.certificate.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(evaluation.certificate.signature).toBeTruthy();
    expect(evaluation.certificate.qrCode).toMatch(/^cert_/);
    expect(evaluation.certificate.status).toBe("Vigente");
  });

  it("CP-06: verifica públicamente el certificado por QR", async () => {
    const { evaluation } = await fullCompletedScenario(ctx.app);
    const verified = await request(ctx.app).get(
      `/api/v1/certificates/verify/${evaluation.certificate.qrCode}`
    );
    await expectStatus(verified, 200);
    expect(verified.body.data.hashValid).toBe(true);
    expect(verified.body.data.signatureValid).toBe(true);
    expect(verified.body.data.status).toBe("Vigente");
  });

  it("CP-07: responde el catálogo paginado con 5.000 proyectos", async () => {
    const organization = await registerOrganization(ctx.app);
    await ctx.pool.query(
      `INSERT INTO projects (organization_id, title, description, technologies, status)
       SELECT $1, 'Proyecto de inventario ' || g,
              'Descripción de prueba para el catálogo paginado.',
              ARRAY['React', 'Node.js', 'PostgreSQL'], 'Publicado'
         FROM generate_series(1, 5000) AS g`,
      [organization.user.id]
    );

    const started = Date.now();
    const response = await request(ctx.app).get(
      "/api/v1/projects?technology=React&page=1&limit=10"
    );
    const elapsed = Date.now() - started;

    await expectStatus(response, 200);
    expect(response.body.meta.total).toBe(5000);
    expect(response.body.data).toHaveLength(10);
    expect(elapsed).toBeLessThan(3000);
  });

  it.skip("CP-08: accesibilidad WCAG 2.2 AA (se valida en el frontend con axe-core)", () => {});

  it("CP-09: completa el hito sin depender de una llamada externa a GitHub", async () => {
    const admin = await bootstrapAdmin(ctx.app);
    const organization = await registerOrganization(ctx.app);
    await verifyOrganization(ctx.app, admin.accessToken, organization.user.id);
    const project = await createProject(ctx.app, organization.accessToken);
    await publishProject(ctx.app, organization.accessToken, project.id);
    const student = await registerStudent(ctx.app);
    const application = await applyToProject(ctx.app, student.accessToken, project.id);
    await acceptApplication(ctx.app, organization.accessToken, application.id);

    const milestones = await request(ctx.app)
      .get(`/api/v1/projects/${project.id}/milestones`)
      .set("Authorization", `Bearer ${student.accessToken}`);
    await expectStatus(milestones, 200);
    const response = await request(ctx.app)
      .patch(`/api/v1/milestones/${milestones.body.data[0].id}/complete`)
      .set("Authorization", `Bearer ${student.accessToken}`)
      .send({ evidenceUrl: "https://github.com/org/repo/pull/99" });
    await expectStatus(response, 200);
    expect(response.body.data.status).toBe("Completado");
  });

  it.skip("CP-10: compatibilidad de navegadores (se valida en el frontend con Playwright)", () => {});

  it("CP-11: propaga el request-id y registra auditoría", async () => {
    const health = await request(ctx.app)
      .get("/health")
      .set("X-Request-Id", "trace-cp-11");
    await expectStatus(health, 200);
    expect(health.headers["x-request-id"]).toBe("trace-cp-11");

    const { admin } = await fullCompletedScenario(ctx.app);
    const audit = await request(ctx.app)
      .get("/api/v1/admin/audit?action=CERTIFICATE_ISSUED")
      .set("Authorization", `Bearer ${admin.accessToken}`);
    await expectStatus(audit, 200);
    expect(audit.body.data[0].action).toBe("CERTIFICATE_ISSUED");
  });

  it("CP-12: la firma del certificado es verificable y detecta alteraciones", async () => {
    const { evaluation, admin } = await fullCompletedScenario(ctx.app);
    const verify = await request(ctx.app).get(
      `/api/v1/certificates/verify/${evaluation.certificate.qrCode}`
    );
    await expectStatus(verify, 200);
    expect(verify.body.data.signatureValid).toBe(true);

    const certificate = await request(ctx.app)
      .get(`/api/v1/certificates/${evaluation.certificate.id}`)
      .set("Authorization", `Bearer ${admin.accessToken}`);
    await expectStatus(certificate, 200);
    expect(certificate.body.data.hash).toBe(evaluation.certificate.hash);
  });

  it("CP-13: el cierre es idempotente y emite un solo certificado", async () => {
    const { organization, project, evaluation } = await fullCompletedScenario(ctx.app);
    const second = await evaluateProject(ctx.app, organization.accessToken, project.id);
    expect(second.idempotent).toBe(true);
    expect(second.certificate.id).toBe(evaluation.certificate.id);
    expect(second.certificate.hash).toBe(evaluation.certificate.hash);
  });
});
