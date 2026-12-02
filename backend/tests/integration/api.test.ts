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
  registerRecruiter,
  registerStudent,
  resetDatabase,
  startTestContext,
  stopTestContext,
  verifyOrganization,
  verifyRecruiter,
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

describe("autenticación y sesión", () => {
  it("registra, inicia sesión, consulta el perfil y rota refresh tokens", async () => {
    const admin = await bootstrapAdmin(ctx.app);
    expect(admin.user.role).toBe("Administrador");

    const student = await registerStudent(ctx.app);
    expect(student.user.role).toBe("Estudiante");
    expect(student.user.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );

    const me = await request(ctx.app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${student.accessToken}`);
    await expectStatus(me, 200);
    expect(me.body.data.email).toBe("ana.restrepo@udea.edu.co");

    const refreshed = await request(ctx.app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: student.refreshToken });
    await expectStatus(refreshed, 200);
    expect(refreshed.body.data.refreshToken).not.toBe(student.refreshToken);

    const oldToken = await request(ctx.app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: student.refreshToken });
    await expectStatus(oldToken, 401);

    const logout = await request(ctx.app)
      .post("/api/v1/auth/logout")
      .send({ refreshToken: refreshed.body.data.refreshToken });
    await expectStatus(logout, 204);

    const afterLogout = await request(ctx.app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: refreshed.body.data.refreshToken });
    await expectStatus(afterLogout, 401);
  });

  it("rechaza correos duplicados y credenciales inválidas", async () => {
    await registerStudent(ctx.app);

    const duplicate = await request(ctx.app)
      .post("/api/v1/auth/register/student")
      .send({
        name: "Otra Persona",
        email: "ana.restrepo@udea.edu.co",
        password: "Estudiante123!",
        university: "UdeA",
        career: "Ingeniería de Sistemas",
        semester: 5,
        skills: ["React"]
      });
    await expectStatus(duplicate, 409);

    const badLogin = await request(ctx.app)
      .post("/api/v1/auth/login")
      .send({ email: "ana.restrepo@udea.edu.co", password: "Incorrecta123!" });
    await expectStatus(badLogin, 401);
  });
});

describe("flujo completo de proyecto, evaluación y certificado", () => {
  it("publica, postula, completa hitos, evalúa, certifica y verifica", async () => {
    const { admin, organization, project, student, application } =
      await fullCompletedScenario(ctx.app);

    const detail = await request(ctx.app)
      .get(`/api/v1/projects/${project.id}`)
      .set("Authorization", `Bearer ${organization.accessToken}`);
    await expectStatus(detail, 200);
    expect(detail.body.data.status).toBe("Finalizado");
    expect(detail.body.data.milestones.every((m: { status: string }) => m.status === "Completado")).toBe(
      true
    );

    const evaluation = await evaluateProject(
      ctx.app,
      organization.accessToken,
      project.id
    );
    expect(evaluation.idempotent).toBe(true);
    expect(evaluation.evaluation.id).toBeTruthy();
    expect(evaluation.certificate.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(evaluation.certificate.signature).toBeTruthy();
    expect(evaluation.certificate.status).toBe("Vigente");

    const verified = await request(ctx.app).get(
      `/api/v1/certificates/verify/${evaluation.certificate.qrCode}`
    );
    await expectStatus(verified, 200);
    expect(verified.body.data.hashValid).toBe(true);
    expect(verified.body.data.signatureValid).toBe(true);
    expect(verified.body.data.studentId).toBe(student.user.id);
    expect(verified.body.data.evaluationScore).toBe(5);

    const wrongQr = await request(ctx.app).get(
      "/api/v1/certificates/verify/cert_no_existe"
    );
    await expectStatus(wrongQr, 404);

    const recruiter = await registerRecruiter(ctx.app);
    const blocked = await request(ctx.app)
      .get("/api/v1/talent")
      .set("Authorization", `Bearer ${recruiter.accessToken}`);
    await expectStatus(blocked, 403);

    await verifyRecruiter(ctx.app, admin.accessToken, recruiter.user.id);
    const talent = await request(ctx.app)
      .get("/api/v1/talent")
      .set("Authorization", `Bearer ${recruiter.accessToken}`);
    await expectStatus(talent, 200);
    expect(talent.body.data).toHaveLength(1);
    expect(talent.body.data[0].studentId).toBe(student.user.id);

    const metrics = await request(ctx.app)
      .get("/api/v1/admin/metrics")
      .set("Authorization", `Bearer ${admin.accessToken}`);
    await expectStatus(metrics, 200);
    expect(metrics.body.data.projects.finished).toBe(1);
    expect(metrics.body.data.certificates.valid).toBe(1);

    const audit = await request(ctx.app)
      .get("/api/v1/admin/audit?action=CERTIFICATE_ISSUED")
      .set("Authorization", `Bearer ${admin.accessToken}`);
    await expectStatus(audit, 200);
    expect(audit.body.data.length).toBeGreaterThan(0);

    const notifications = await request(ctx.app)
      .get("/api/v1/me/notifications")
      .set("Authorization", `Bearer ${student.accessToken}`);
    await expectStatus(notifications, 200);
    expect(
      notifications.body.data.some(
        (notification: { type: string }) => notification.type === "CERTIFICATE_ISSUED"
      )
    ).toBe(true);

    expect(application.status).toBe("Pendiente");
  });

  it("calcula la coincidencia de habilidades y rechaza postulaciones duplicadas", async () => {
    const admin = await bootstrapAdmin(ctx.app);
    const organization = await registerOrganization(ctx.app);
    await verifyOrganization(ctx.app, admin.accessToken, organization.user.id);
    const project = await createProject(ctx.app, organization.accessToken);
    await publishProject(ctx.app, organization.accessToken, project.id);
    const student = await registerStudent(ctx.app);

    const application = await applyToProject(ctx.app, student.accessToken, project.id);
    expect(application.matchingScore).toBe(75);

    const duplicate = await request(ctx.app)
      .post(`/api/v1/projects/${project.id}/applications`)
      .set("Authorization", `Bearer ${student.accessToken}`)
      .send({ message: "Otra propuesta suficientemente larga para pasar la validación." });
    await expectStatus(duplicate, 409);

    const list = await request(ctx.app)
      .get(`/api/v1/projects/${project.id}/applications`)
      .set("Authorization", `Bearer ${organization.accessToken}`);
    await expectStatus(list, 200);
    expect(list.body.data[0].matchingScore).toBe(75);
  });

  it("rechaza las demás postulaciones al aceptar una", async () => {
    const admin = await bootstrapAdmin(ctx.app);
    const organization = await registerOrganization(ctx.app);
    await verifyOrganization(ctx.app, admin.accessToken, organization.user.id);
    const project = await createProject(ctx.app, organization.accessToken);
    await publishProject(ctx.app, organization.accessToken, project.id);

    const first = await registerStudent(ctx.app);
    const second = await registerStudent(ctx.app, {
      email: "otro@udea.edu.co",
      name: "Otro Estudiante"
    });
    const application1 = await applyToProject(ctx.app, first.accessToken, project.id);
    const application2 = await applyToProject(ctx.app, second.accessToken, project.id);

    await acceptApplication(ctx.app, organization.accessToken, application1.id);

    const rejected = await request(ctx.app)
      .get(`/api/v1/projects/${project.id}/applications`)
      .set("Authorization", `Bearer ${organization.accessToken}`);
    await expectStatus(rejected, 200);
    const secondApplication = rejected.body.data.find(
      (item: { id: string }) => item.id === application2.id
    );
    expect(secondApplication.status).toBe("Rechazada");
  });
});

describe("hitos, reapertura y evaluación", () => {
  it("valida la URL, permite reabrir y exige todos los hitos completos", async () => {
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
    const milestoneId = milestones.body.data[0].id;

    const invalidUrl = await request(ctx.app)
      .patch(`/api/v1/milestones/${milestoneId}/complete`)
      .set("Authorization", `Bearer ${student.accessToken}`)
      .send({ evidenceUrl: "https://gitlab.com/org/repo" });
    await expectStatus(invalidUrl, 422);

    await completeMilestone(ctx.app, student.accessToken, milestoneId);

    const prematureEvaluation = await request(ctx.app)
      .post(`/api/v1/projects/${project.id}/evaluation`)
      .set("Authorization", `Bearer ${organization.accessToken}`)
      .send({
        score: 5,
        comment: "Comentario suficientemente largo para la prueba de evaluación.",
        role: "Desarrolladora Full Stack",
        repositoryUrl: "https://github.com/fundacion-semilla/inventario",
        experienceMonths: 4
      });
    await expectStatus(prematureEvaluation, 409);

    const reopen = await request(ctx.app)
      .patch(`/api/v1/milestones/${milestoneId}/reopen`)
      .set("Authorization", `Bearer ${organization.accessToken}`)
      .send({ reason: "La evidencia no incluye las pruebas del módulo." });
    await expectStatus(reopen, 200);
    expect(reopen.body.data.status).toBe("En Revisión");

    await completeMilestone(ctx.app, student.accessToken, milestoneId);
    await completeAllMilestones(ctx.app, student.accessToken, project.id);

    const evaluation = await evaluateProject(
      ctx.app,
      organization.accessToken,
      project.id
    );
    expect(evaluation.idempotent).toBe(false);
  });

  it("valida UUID, cuerpos y fechas de hitos", async () => {
    const invalidUuid = await request(ctx.app).get("/api/v1/projects/no-es-uuid");
    await expectStatus(invalidUuid, 422);

    const admin = await bootstrapAdmin(ctx.app);
    const organization = await registerOrganization(ctx.app);
    await verifyOrganization(ctx.app, admin.accessToken, organization.user.id);

    const invalidBody = await request(ctx.app)
      .post("/api/v1/projects")
      .set("Authorization", `Bearer ${organization.accessToken}`)
      .send({ title: "x" });
    await expectStatus(invalidBody, 422);

    const pastDate = await request(ctx.app)
      .post("/api/v1/projects")
      .set("Authorization", `Bearer ${organization.accessToken}`)
      .send({
        title: "Proyecto con fecha pasada",
        description: "Descripción suficientemente larga para pasar la validación.",
        technologies: ["React"],
        milestones: [{ description: "Hito antiguo", dueDate: "2020-01-01" }]
      });
    await expectStatus(pastDate, 422);
  });
});

describe("control de acceso y notificaciones", () => {
  it("aplica RBAC y registra notificaciones del flujo", async () => {
    const admin = await bootstrapAdmin(ctx.app);
    const organization = await registerOrganization(ctx.app);
    const project = await createProject(ctx.app, organization.accessToken);

    const unpublished = await request(ctx.app)
      .patch(`/api/v1/projects/${project.id}/publish`)
      .set("Authorization", `Bearer ${organization.accessToken}`);
    await expectStatus(unpublished, 403);

    await verifyOrganization(ctx.app, admin.accessToken, organization.user.id);
    await publishProject(ctx.app, organization.accessToken, project.id);

    const student = await registerStudent(ctx.app);
    const studentCreate = await request(ctx.app)
      .post("/api/v1/projects")
      .set("Authorization", `Bearer ${student.accessToken}`)
      .send({
        title: "Proyecto de estudiante",
        description: "Descripción suficientemente larga para pasar la validación.",
        technologies: ["React"],
        milestones: [{ description: "Hito", dueDate: "2030-01-01" }]
      });
    await expectStatus(studentCreate, 403);

    const application = await applyToProject(ctx.app, student.accessToken, project.id);
    const orgNotifications = await request(ctx.app)
      .get("/api/v1/me/notifications")
      .set("Authorization", `Bearer ${organization.accessToken}`);
    await expectStatus(orgNotifications, 200);
    expect(
      orgNotifications.body.data.some(
        (notification: { type: string }) => notification.type === "APPLICATION_RECEIVED"
      )
    ).toBe(true);

    await acceptApplication(ctx.app, organization.accessToken, application.id);
    const studentNotifications = await request(ctx.app)
      .get("/api/v1/me/notifications")
      .set("Authorization", `Bearer ${student.accessToken}`);
    await expectStatus(studentNotifications, 200);
    expect(
      studentNotifications.body.data.some(
        (notification: { type: string }) => notification.type === "APPLICATION_ACCEPTED"
      )
    ).toBe(true);

    const milestones = await request(ctx.app)
      .get(`/api/v1/projects/${project.id}/milestones`)
      .set("Authorization", `Bearer ${organization.accessToken}`);
    await expectStatus(milestones, 200);
    const orgComplete = await request(ctx.app)
      .patch(`/api/v1/milestones/${milestones.body.data[0].id}/complete`)
      .set("Authorization", `Bearer ${organization.accessToken}`)
      .send({ evidenceUrl: "https://github.com/org/repo/pull/1" });
    await expectStatus(orgComplete, 403);

    const recruiter = await registerRecruiter(ctx.app);
    const metrics = await request(ctx.app)
      .get("/api/v1/admin/metrics")
      .set("Authorization", `Bearer ${recruiter.accessToken}`);
    await expectStatus(metrics, 403);
  });

  it("revoca un certificado y lo excluye del catálogo de talento", async () => {
    const { admin, evaluation } = await fullCompletedScenario(ctx.app);
    const recruiter = await registerRecruiter(ctx.app);
    await verifyRecruiter(ctx.app, admin.accessToken, recruiter.user.id);

    const revoke = await request(ctx.app)
      .post(`/api/v1/certificates/${evaluation.certificate.id}/revoke`)
      .set("Authorization", `Bearer ${admin.accessToken}`)
      .send({ reason: "La evidencia del repositorio fue alterada después de la emisión." });
    await expectStatus(revoke, 200);
    expect(revoke.body.data.status).toBe("Revocado");

    const verify = await request(ctx.app).get(
      `/api/v1/certificates/verify/${evaluation.certificate.qrCode}`
    );
    await expectStatus(verify, 200);
    expect(verify.body.data.status).toBe("Revocado");
    expect(verify.body.data.signatureValid).toBe(true);

    const talent = await request(ctx.app)
      .get("/api/v1/talent")
      .set("Authorization", `Bearer ${recruiter.accessToken}`);
    await expectStatus(talent, 200);
    expect(talent.body.data).toHaveLength(0);
  });
});

describe("robustez, seguridad y observabilidad", () => {
  it("rechaza JWT manipulados", async () => {
    const student = await registerStudent(ctx.app);
    const tampered = `${student.accessToken.slice(0, -2)}xx`;
    const response = await request(ctx.app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${tampered}`);
    await expectStatus(response, 401);
  });

  it("impide que una organización acceda o modifique recursos de otra", async () => {
    const admin = await bootstrapAdmin(ctx.app);
    const organizationA = await registerOrganization(ctx.app);
    await verifyOrganization(ctx.app, admin.accessToken, organizationA.user.id);
    const project = await createProject(ctx.app, organizationA.accessToken);
    await publishProject(ctx.app, organizationA.accessToken, project.id);

    const organizationB = await registerOrganization(ctx.app, {
      email: "otra@fundacion.org",
      name: "Otra Fundación",
      nit: "901000111-2"
    });
    await verifyOrganization(ctx.app, admin.accessToken, organizationB.user.id);

    const publish = await request(ctx.app)
      .patch(`/api/v1/projects/${project.id}/publish`)
      .set("Authorization", `Bearer ${organizationB.accessToken}`);
    await expectStatus(publish, 403);

    const applications = await request(ctx.app)
      .get(`/api/v1/projects/${project.id}/applications`)
      .set("Authorization", `Bearer ${organizationB.accessToken}`);
    await expectStatus(applications, 403);
  });

  it("no es vulnerable a inyección SQL en filtros", async () => {
    const response = await request(ctx.app).get(
      "/api/v1/projects?q=%27%20OR%201%3D1%20--&technology=%27%20OR%201%3D1%20--"
    );
    await expectStatus(response, 200);
    expect(Array.isArray(response.body.data)).toBe(true);
  });

  it("expone métricas Prometheus y contadores de negocio", async () => {
    await fullCompletedScenario(ctx.app);
    const metrics = await request(ctx.app).get("/metrics");
    await expectStatus(metrics, 200);
    expect(metrics.text).toContain("http_requests_total");
    expect(metrics.text).toContain("http_request_duration_seconds_bucket");
    expect(metrics.text).toContain("db_pool_connections_total");
    expect(metrics.text).toContain("business_certificates_issued_total");
    expect(metrics.text).toContain("business_certificates_verified_total");
  });

  it("mantiene idempotencia bajo dos cierres concurrentes", async () => {
    const admin = await bootstrapAdmin(ctx.app);
    const organization = await registerOrganization(ctx.app);
    await verifyOrganization(ctx.app, admin.accessToken, organization.user.id);
    const project = await createProject(ctx.app, organization.accessToken);
    await publishProject(ctx.app, organization.accessToken, project.id);
    const student = await registerStudent(ctx.app);
    const application = await applyToProject(ctx.app, student.accessToken, project.id);
    await acceptApplication(ctx.app, organization.accessToken, application.id);
    await completeAllMilestones(ctx.app, student.accessToken, project.id);

    const [first, second] = await Promise.all([
      request(ctx.app)
        .post(`/api/v1/projects/${project.id}/evaluation`)
        .set("Authorization", `Bearer ${organization.accessToken}`)
        .send({
          score: 5,
          comment: "Cierre concurrente con comentario suficientemente largo.",
          role: "Desarrolladora Full Stack",
          repositoryUrl: "https://github.com/fundacion-semilla/inventario",
          experienceMonths: 4
        }),
      request(ctx.app)
        .post(`/api/v1/projects/${project.id}/evaluation`)
        .set("Authorization", `Bearer ${organization.accessToken}`)
        .send({
          score: 5,
          comment: "Cierre concurrente con comentario suficientemente largo.",
          role: "Desarrolladora Full Stack",
          repositoryUrl: "https://github.com/fundacion-semilla/inventario",
          experienceMonths: 4
        })
    ]);

    await expectStatus(first, [200, 201]);
    await expectStatus(second, [200, 201]);
    expect(first.body.data.certificate.id).toBe(second.body.data.certificate.id);
    expect(
      [first.body.data.idempotent, second.body.data.idempotent].some(Boolean)
    ).toBe(true);
  });
});
