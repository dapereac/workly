import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  acceptApplication,
  applyToProject,
  bootstrapAdmin,
  completeMilestone,
  createProject,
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
  type TestContext
} from "../helpers/testContext";

let ctx: TestContext;

beforeAll(async () => {
  ctx = await startTestContext();
});

afterAll(async () => {
  await stopTestContext(ctx);
});

beforeEach(async () => {
  await resetDatabase(ctx.pool);
});

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

describe("perfiles y planes", () => {
  it("el estudiante edita su perfil y su disponibilidad", async () => {
    const student = await registerStudent(ctx.app);
    const response = await request(ctx.app)
      .patch("/api/v1/me/profile")
      .set(auth(student.accessToken))
      .send({
        name: "Ana María Restrepo",
        university: "Universidad de Antioquia",
        career: "Ingeniería de Sistemas",
        semester: 9,
        skills: ["React", "Node.js"],
        bio: "Me gusta el desarrollo web",
        githubUrl: "https://github.com/ana",
        linkedinUrl: "",
        availabilityHours: 15
      });
    await expectStatus(response, 200);
    expect(response.body.data.profile.semester).toBe(9);
    expect(response.body.data.profile.availabilityHours).toBe(15);
    expect(response.body.data.profile.linkedinUrl).toBeNull();
  });

  it("solo los estudiantes Premium se postulan a retos con apoyo económico", async () => {
    const admin = await bootstrapAdmin(ctx.app);
    const organization = await registerOrganization(ctx.app);
    await verifyOrganization(ctx.app, admin.accessToken, organization.user.id);
    const project = await createProject(ctx.app, organization.accessToken, { payment: 500000 } as never);
    await publishProject(ctx.app, organization.accessToken, project.id);
    const student = await registerStudent(ctx.app);

    const blocked = await request(ctx.app)
      .post(`/api/v1/projects/${project.id}/applications`)
      .set(auth(student.accessToken))
      .send({ message: "Quiero participar en este reto con apoyo económico." });
    await expectStatus(blocked, 403);

    const plan = await request(ctx.app)
      .patch("/api/v1/me/plan")
      .set(auth(student.accessToken))
      .send({ plan: "Premium" });
    await expectStatus(plan, 200);
    expect(plan.body.data.profile.subscriptionLevel).toBe("Premium");

    await applyToProject(ctx.app, student.accessToken, project.id);
  });

  it("una organización no puede activar el plan Premium de estudiante", async () => {
    const organization = await registerOrganization(ctx.app);
    const response = await request(ctx.app)
      .patch("/api/v1/me/plan")
      .set(auth(organization.accessToken))
      .send({ plan: "Premium" });
    await expectStatus(response, 422);
  });
});

describe("retos", () => {
  it("edita un borrador y filtra el catálogo por categoría y dificultad", async () => {
    const admin = await bootstrapAdmin(ctx.app);
    const organization = await registerOrganization(ctx.app);
    await verifyOrganization(ctx.app, admin.accessToken, organization.user.id);
    const project = await createProject(ctx.app, organization.accessToken);

    const edit = await request(ctx.app)
      .put(`/api/v1/projects/${project.id}`)
      .set(auth(organization.accessToken))
      .send({
        title: "Dashboard de donaciones",
        description: "Tablero con las donaciones por mes y por sede de la fundación.",
        technologies: ["Python", "SQL"],
        category: "Datos",
        difficulty: "Avanzado",
        modality: "Híbrido",
        milestones: [{ description: "Tablero publicado", dueDate: "2030-03-01" }]
      });
    await expectStatus(edit, 200);
    expect(edit.body.data.milestones).toHaveLength(1);
    await publishProject(ctx.app, organization.accessToken, project.id);

    const again = await request(ctx.app)
      .put(`/api/v1/projects/${project.id}`)
      .set(auth(organization.accessToken))
      .send({ ...edit.body.data, milestones: [{ description: "Otro hito", dueDate: "2030-03-01" }] });
    await expectStatus(again, 409);

    const found = await request(ctx.app).get("/api/v1/projects?category=Datos&difficulty=Avanzado");
    await expectStatus(found, 200);
    expect(found.body.data).toHaveLength(1);
    const empty = await request(ctx.app).get("/api/v1/projects?category=Móvil");
    expect(empty.body.data).toHaveLength(0);
  });

  it("la organización aprueba un hito en revisión y el estudiante ve el comentario al reabrir", async () => {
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
      .set(auth(student.accessToken));
    const milestoneId = milestones.body.data[0].id;
    await completeMilestone(ctx.app, student.accessToken, milestoneId);

    const reopen = await request(ctx.app)
      .patch(`/api/v1/milestones/${milestoneId}/reopen`)
      .set(auth(organization.accessToken))
      .send({ reason: "Falta documentar la API en el README." });
    await expectStatus(reopen, 200);
    expect(reopen.body.data.reviewComment).toBe("Falta documentar la API en el README.");

    const approve = await request(ctx.app)
      .patch(`/api/v1/milestones/${milestoneId}/approve`)
      .set(auth(organization.accessToken));
    await expectStatus(approve, 200);
    expect(approve.body.data.status).toBe("Completado");
    expect(approve.body.data.reviewComment).toBeNull();
  });
});

describe("cierre del proyecto", () => {
  it("el estudiante califica la experiencia una sola vez y la organización la ve", async () => {
    const { organization, project, student } = await fullCompletedScenario(ctx.app);

    const rating = await request(ctx.app)
      .post(`/api/v1/projects/${project.id}/rating`)
      .set(auth(student.accessToken))
      .send({ score: 4, comment: "Muy buen acompañamiento de la fundación." });
    await expectStatus(rating, 201);

    const twice = await request(ctx.app)
      .post(`/api/v1/projects/${project.id}/rating`)
      .set(auth(student.accessToken))
      .send({ score: 5, comment: "Otra calificación para el mismo proyecto." });
    await expectStatus(twice, 409);

    const received = await request(ctx.app).get("/api/v1/me/ratings").set(auth(organization.accessToken));
    await expectStatus(received, 200);
    expect(received.body.data.average).toBe(4);

    const evaluation = await request(ctx.app)
      .get(`/api/v1/projects/${project.id}/evaluation`)
      .set(auth(student.accessToken));
    await expectStatus(evaluation, 200);
    expect(evaluation.body.data.evaluation.score).toBe(5);
    expect(evaluation.body.data.rating.score).toBe(4);
  });

  it("descarga el certificado en PDF y JSON, genera QR y lista los certificados del estudiante", async () => {
    const { student, evaluation } = await fullCompletedScenario(ctx.app);
    const qr = evaluation.certificate.qrCode;

    const pdf = await request(ctx.app).get(`/api/v1/certificates/verify/${qr}/download?formato=pdf`);
    await expectStatus(pdf, 200);
    expect(pdf.headers["content-type"]).toContain("application/pdf");

    const json = await request(ctx.app).get(`/api/v1/certificates/verify/${qr}/download?formato=json`);
    await expectStatus(json, 200);
    expect(JSON.parse(json.text).codigo).toBe(qr);

    const image = await request(ctx.app).get(`/api/v1/qr?texto=${encodeURIComponent("https://workly.co")}`);
    await expectStatus(image, 200);
    expect(image.headers["content-type"]).toContain("image/svg+xml");

    const mine = await request(ctx.app).get("/api/v1/me/certificates").set(auth(student.accessToken));
    await expectStatus(mine, 200);
    expect(mine.body.data[0].verificationUrl).toContain(qr);
  });
});

describe("seguridad y administración", () => {
  it("bloquea la cuenta después de 5 intentos fallidos", async () => {
    const student = await registerStudent(ctx.app);
    for (let i = 0; i < 5; i++) {
      const wrong = await request(ctx.app)
        .post("/api/v1/auth/login")
        .send({ email: student.user.email, password: "ClaveIncorrecta1" });
      await expectStatus(wrong, 401);
    }
    const locked = await request(ctx.app)
      .post("/api/v1/auth/login")
      .send({ email: student.user.email, password: "Segura123!" });
    await expectStatus(locked, 423);
  });

  it("el administrador lista y verifica reclutadores", async () => {
    const admin = await bootstrapAdmin(ctx.app);
    const recruiter = await registerRecruiter(ctx.app);

    const pending = await request(ctx.app)
      .get("/api/v1/admin/recruiters?status=Pendiente")
      .set(auth(admin.accessToken));
    await expectStatus(pending, 200);
    expect(pending.body.data).toHaveLength(1);

    const verify = await request(ctx.app)
      .patch(`/api/v1/admin/recruiters/${recruiter.user.id}/verify`)
      .set(auth(admin.accessToken))
      .send({ status: "Verificado" });
    await expectStatus(verify, 200);

    const organizations = await request(ctx.app)
      .get("/api/v1/admin/organizations")
      .set(auth(admin.accessToken));
    await expectStatus(organizations, 200);

    const notifications = await request(ctx.app)
      .get("/api/v1/me/notifications")
      .set(auth(recruiter.accessToken));
    expect(notifications.body.meta.unread).toBe(1);
    await request(ctx.app).patch("/api/v1/me/notifications/read").set(auth(recruiter.accessToken));
    const read = await request(ctx.app)
      .get("/api/v1/me/notifications")
      .set(auth(recruiter.accessToken));
    expect(read.body.meta.unread).toBe(0);
  });
});
