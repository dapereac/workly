import "dotenv/config";
import type { Pool } from "pg";
import { loadConfig } from "../config";
import { createPool, withTransaction } from "./pool";
import { runMigrations } from "./migrate";
import { hashPassword } from "../auth/password";
import { calculateMatchingScore } from "../domain/matching";
import { UserRepository, type UserRecord } from "../repositories/userRepository";
import { ProjectRepository, type CreateProjectInput } from "../repositories/projectRepository";
import { ApplicationRepository } from "../repositories/applicationRepository";
import { NotificationRepository } from "../repositories/notificationRepository";
import { EvaluationRepository } from "../repositories/evaluationRepository";
import { RatingRepository } from "../repositories/ratingRepository";
import { buildServices } from "../services";

const PASSWORD = "Demo1234!";

function daysFromNow(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

async function main() {
  const config = loadConfig();
  const pool = createPool(config.DATABASE_URL);
  await runMigrations(pool);

  const users = new UserRepository(pool);
  if (await users.findByEmail("org@del-aula.local")) {
    console.log("La base de datos ya tiene los datos de demostración.");
    await pool.end();
    return;
  }

  await seed(pool, config);
  await pool.end();
}

async function seed(pool: Pool, config: ReturnType<typeof loadConfig>) {
  const users = new UserRepository(pool);
  const projects = new ProjectRepository(pool);
  const applications = new ApplicationRepository(pool);
  const notifications = new NotificationRepository(pool);
  const evaluations = new EvaluationRepository(pool);
  const ratings = new RatingRepository(pool);
  const services = buildServices(pool, config);
  const passwordHash = await hashPassword(PASSWORD);

  const adminEmail = config.ADMIN_EMAIL ?? "admin@del-aula.local";
  const adminPassword = config.ADMIN_PASSWORD ?? "Admin1234!";
  const admin =
    (await users.findByEmail(adminEmail)) ??
    (await users.createAdmin({
      name: "Administrador Workly",
      email: adminEmail,
      passwordHash: await hashPassword(adminPassword)
    }));

  const semilla = await users.createOrganization({
    name: "Fundación Semilla Digital",
    email: "org@del-aula.local",
    passwordHash,
    nit: "900123456-7",
    sector: "Educación",
    organizationType: "Fundación"
  });
  await users.updateOrganizationProfile(semilla.id, {
    sector: "Educación",
    organizationType: "Fundación",
    description: "Fundación que acerca la tecnología a niños y jóvenes de barrios populares de Medellín.",
    website: "https://semilladigital.org",
    location: "Medellín, Antioquia"
  });
  await users.verifyOrganization(semilla.id, "Verificado", admin.id);

  const tech = await users.createOrganization({
    name: "Tech Solutions S.A.S.",
    email: "techsolutions@del-aula.local",
    passwordHash,
    nit: "901555222-1",
    sector: "Tecnología / Software",
    organizationType: "PYME"
  });
  await users.updateOrganizationProfile(tech.id, {
    sector: "Tecnología / Software",
    organizationType: "PYME",
    description: "Empresa de soluciones tecnológicas enfocada en transformación digital para comercios.",
    website: "https://techsolutions.co",
    location: "Bogotá, Cundinamarca"
  });
  await users.verifyOrganization(tech.id, "Verificado", admin.id);
  await users.setPlan(tech.id, "Organizacion", "Destacado");

  const espiga = await users.createOrganization({
    name: "Panadería La Espiga",
    email: "laespiga@del-aula.local",
    passwordHash,
    nit: "1037654321",
    sector: "Alimentos",
    organizationType: "Microempresa"
  });
  await users.updateOrganizationProfile(espiga.id, {
    sector: "Alimentos",
    organizationType: "Microempresa",
    description: "Panadería familiar que quiere recibir pedidos por internet.",
    location: "Ayapel, Córdoba"
  });

  const ana = await createStudent(users, passwordHash, {
    name: "Ana María Restrepo",
    email: "estudiante@udea.edu.co",
    university: "Universidad de Antioquia",
    career: "Ingeniería de Sistemas",
    semester: 8,
    skills: ["React", "Node.js", "PostgreSQL", "Git"],
    bio: "Estudiante de Ingeniería de Sistemas. Me gusta el desarrollo web y los proyectos con impacto social.",
    location: "Medellín, Antioquia",
    githubUrl: "https://github.com/octocat",
    availabilityHours: 12
  });
  const carlos = await createStudent(users, passwordHash, {
    name: "Carlos Andrés Valencia",
    email: "carlos@udea.edu.co",
    university: "Universidad de Antioquia",
    career: "Ingeniería de Sistemas",
    semester: 10,
    skills: ["React", "TypeScript", "CSS", "Figma", "Node.js"],
    bio: "Desarrollador frontend. Me interesa el diseño de interfaces accesibles.",
    location: "Envigado, Antioquia",
    githubUrl: "https://github.com/octocat",
    availabilityHours: 20
  });
  await users.setPlan(carlos.id, "Estudiante", "Premium");
  const laura = await createStudent(users, passwordHash, {
    name: "Laura Gómez",
    email: "laura@unal.edu.co",
    university: "Universidad Nacional de Colombia",
    career: "Ingeniería de Sistemas e Informática",
    semester: 7,
    skills: ["Python", "SQL", "Pandas", "Power BI"],
    bio: "Me apasiona el análisis de datos.",
    location: "Bogotá",
    availabilityHours: 15
  });
  const juan = await createStudent(users, passwordHash, {
    name: "Juan Pérez",
    email: "juan@itm.edu.co",
    university: "Instituto Tecnológico Metropolitano",
    career: "Ingeniería de Sistemas",
    semester: 6,
    skills: ["JavaScript", "HTML", "CSS", "Node.js"],
    availabilityHours: 8
  });

  await users.createRecruiter({
    name: "Carlos Gómez",
    email: "reclutador@techcolombia.co",
    passwordHash,
    company: "Tech Colombia",
    position: "Líder de selección",
    verified: true
  });
  await users.createRecruiter({
    name: "Sofía Ríos",
    email: "sofia@talentoandino.co",
    passwordHash,
    company: "Talento Andino",
    position: "Reclutadora TI"
  });

  const inventario = await createProject(projects, semilla.id, {
    title: "Automatización de inventario para la fundación",
    description:
      "Necesitamos una aplicación web para llevar el control del inventario de donaciones (computadores, libros y útiles) y saber qué se entrega a cada sede.",
    technologies: ["React", "Node.js", "PostgreSQL", "Docker"],
    category: "Desarrollo Web",
    modality: "Remoto",
    difficulty: "Intermedio",
    startDate: daysFromNow(15),
    endDate: daysFromNow(150),
    milestones: [
      { description: "Modelo de datos y API de inventario", dueDate: daysFromNow(45) },
      { description: "Panel web de inventario y reportes", dueDate: daysFromNow(100) },
      { description: "Despliegue y capacitación al equipo", dueDate: daysFromNow(140) }
    ]
  }, "Publicado");

  const beneficiarios = await createProject(projects, semilla.id, {
    title: "Sistema de registro de beneficiarios",
    description:
      "Formulario web para registrar a los niños y familias que atendemos, con búsqueda y reportes mensuales para los donantes.",
    technologies: ["React", "Node.js", "PostgreSQL"],
    category: "Desarrollo Web",
    modality: "Híbrido",
    difficulty: "Intermedio",
    startDate: daysFromNow(-60),
    endDate: daysFromNow(60),
    milestones: [
      { description: "Diseño de la base de datos y login", dueDate: daysFromNow(-30) },
      { description: "Formulario de registro y búsqueda", dueDate: daysFromNow(10) },
      { description: "Reportes mensuales en PDF", dueDate: daysFromNow(50) }
    ]
  }, "Publicado");

  const webFundacion = await createProject(projects, semilla.id, {
    title: "Página web institucional de la fundación",
    description:
      "Sitio web con la historia de la fundación, los programas, un formulario de contacto y la sección para recibir voluntarios.",
    technologies: ["React", "CSS", "Git"],
    category: "Desarrollo Web",
    modality: "Remoto",
    difficulty: "Principiante",
    startDate: daysFromNow(-150),
    endDate: daysFromNow(-60),
    milestones: [
      { description: "Maquetación de las secciones principales", dueDate: daysFromNow(-120) },
      { description: "Formulario de contacto y despliegue", dueDate: daysFromNow(-70) }
    ]
  }, "Publicado");

  await createProject(projects, semilla.id, {
    title: "App móvil para coordinar voluntarios",
    description:
      "Aplicación móvil sencilla para que los voluntarios vean los turnos de la semana y confirmen su asistencia.",
    technologies: ["Flutter", "Firebase"],
    category: "Móvil",
    modality: "Presencial",
    difficulty: "Principiante",
    startDate: daysFromNow(20),
    endDate: daysFromNow(120),
    milestones: [
      { description: "Prototipo de pantallas", dueDate: daysFromNow(40) },
      { description: "Versión funcional publicada", dueDate: daysFromNow(110) }
    ]
  }, "Publicado");

  const dashboard = await createProject(projects, tech.id, {
    title: "Dashboard de analítica de ventas",
    description:
      "Tablero con las ventas por ciudad, producto y mes para que los gerentes tomen decisiones. Los datos están en una base SQL.",
    technologies: ["Python", "SQL", "Power BI"],
    category: "Datos",
    modality: "Híbrido",
    difficulty: "Avanzado",
    payment: 500000,
    startDate: daysFromNow(10),
    endDate: daysFromNow(100),
    milestones: [
      { description: "Limpieza y modelo de los datos", dueDate: daysFromNow(40) },
      { description: "Tablero publicado con indicadores", dueDate: daysFromNow(90) }
    ]
  }, "Publicado");

  await createProject(projects, tech.id, {
    title: "Módulo de comentarios para la app web",
    description:
      "Agregar comentarios con respuestas y moderación a la aplicación web de clientes. Ya existe el backend en Node.js.",
    technologies: ["React", "TypeScript", "Node.js"],
    category: "Desarrollo Web",
    modality: "Remoto",
    difficulty: "Intermedio",
    payment: 700000,
    startDate: daysFromNow(7),
    endDate: daysFromNow(80),
    milestones: [
      { description: "API de comentarios", dueDate: daysFromNow(30) },
      { description: "Interfaz y moderación", dueDate: daysFromNow(70) }
    ]
  }, "Publicado");

  await createProject(projects, tech.id, {
    title: "Automatizar reportes de Excel con Python",
    description:
      "Cada semana un empleado arma a mano un reporte en Excel. Queremos un script que lo genere solo a partir de los archivos de ventas.",
    technologies: ["Python", "Pandas", "Excel"],
    category: "Automatización",
    modality: "Remoto",
    difficulty: "Principiante",
    startDate: daysFromNow(5),
    endDate: daysFromNow(50),
    milestones: [
      { description: "Script que lee los archivos de ventas", dueDate: daysFromNow(20) },
      { description: "Reporte final generado automáticamente", dueDate: daysFromNow(45) }
    ]
  }, "Publicado");

  const rediseno = await createProject(projects, tech.id, {
    title: "Rediseño UI/UX de la app de clientes",
    description:
      "Rediseñar las pantallas principales de la aplicación de clientes para que sean más fáciles de usar y accesibles.",
    technologies: ["Figma", "React", "CSS"],
    category: "Diseño UI/UX",
    modality: "Remoto",
    difficulty: "Intermedio",
    startDate: daysFromNow(-240),
    endDate: daysFromNow(-50),
    milestones: [
      { description: "Investigación con usuarios y prototipo", dueDate: daysFromNow(-180) },
      { description: "Implementación de las nuevas pantallas", dueDate: daysFromNow(-60) }
    ]
  }, "Publicado");

  await createProject(projects, tech.id, {
    title: "Bot de WhatsApp para pedidos",
    description: "Bot que responda preguntas frecuentes y tome pedidos sencillos por WhatsApp.",
    technologies: ["Node.js", "API REST"],
    category: "Automatización",
    modality: "Remoto",
    difficulty: "Avanzado",
    milestones: [{ description: "Bot respondiendo preguntas frecuentes", dueDate: daysFromNow(60) }]
  }, "Borrador");

  await createProject(projects, espiga.id, {
    title: "Catálogo web de productos y pedidos",
    description: "Página donde los clientes vean el pan del día y puedan hacer pedidos para recoger.",
    technologies: ["HTML", "CSS", "JavaScript"],
    category: "Desarrollo Web",
    modality: "Remoto",
    difficulty: "Principiante",
    milestones: [{ description: "Catálogo publicado", dueDate: daysFromNow(40) }]
  }, "Borrador");

  const apply = async (projectId: string, student: UserRecord, skills: string[], techs: string[], message: string) => {
    const application = await applications.create({
      projectId,
      studentId: student.id,
      message,
      matchingScore: calculateMatchingScore(skills, techs)
    });
    return application;
  };

  const app1 = await apply(inventario, juan, ["JavaScript", "HTML", "CSS", "Node.js"], ["React", "Node.js", "PostgreSQL", "Docker"],
    "Hola, tengo experiencia con Node.js y quiero aprender React con un proyecto real. Puedo dedicar 8 horas a la semana.");
  await notifications.create({ userId: semilla.id, type: "APPLICATION_RECEIVED", payload: { applicationId: app1.id, projectId: inventario } });
  const app2 = await apply(inventario, ana, ["React", "Node.js", "PostgreSQL", "Git"], ["React", "Node.js", "PostgreSQL", "Docker"],
    "Ya trabajé con la fundación en su página web y me gustaría ayudar con el inventario. Manejo React, Node.js y PostgreSQL.");
  await notifications.create({ userId: semilla.id, type: "APPLICATION_RECEIVED", payload: { applicationId: app2.id, projectId: inventario } });
  const app3 = await apply(dashboard, carlos, ["React", "TypeScript", "CSS", "Figma", "Node.js"], ["Python", "SQL", "Power BI"],
    "Aunque mi fuerte es el frontend, quiero aprender análisis de datos. Tengo 20 horas a la semana disponibles.");
  await notifications.create({ userId: tech.id, type: "APPLICATION_RECEIVED", payload: { applicationId: app3.id, projectId: dashboard } });

  const appBenef = await apply(beneficiarios, ana, ["React", "Node.js", "PostgreSQL", "Git"], ["React", "Node.js", "PostgreSQL"],
    "Me interesa mucho este proyecto porque conozco cómo trabaja la fundación. Tengo 12 horas semanales.");
  await applications.updateStatus(appBenef.id, "Aceptada");
  await pool.query(
    `UPDATE projects SET status = 'En Proceso', assigned_student_id = $2, started_at = now() - interval '62 days' WHERE id = $1`,
    [beneficiarios, ana.id]
  );
  const milestonesBenef = await projects.getMilestones(beneficiarios);
  await projects.updateMilestone(milestonesBenef[0].id, {
    status: "Completado",
    evidenceUrl: "https://github.com/octocat/Hello-World/pull/1",
    completedAt: new Date(Date.now() - 35 * 86400000),
    completedBy: ana.id
  });
  await projects.updateMilestone(milestonesBenef[1].id, {
    status: "En Revisión",
    evidenceUrl: "https://github.com/octocat/Hello-World",
    reviewComment: "Falta la búsqueda por documento de identidad. Por favor agrégala y vuelve a enviar."
  });
  await notifications.create({ userId: ana.id, type: "APPLICATION_ACCEPTED", payload: { projectId: beneficiarios } });
  await notifications.create({ userId: ana.id, type: "MILESTONE_REOPENED", payload: { projectId: beneficiarios } });

  await finishProject(pool, projects, applications, evaluations, services, {
    projectId: webFundacion,
    student: ana,
    days: 150,
    message: "Quiero ayudar a la fundación con su página web. Sé React y CSS.",
    evidence: "https://github.com/octocat/Spoon-Knife",
    evaluation: {
      score: 5,
      comment: "Ana cumplió todos los hitos a tiempo, se comunicó muy bien y dejó todo documentado.",
      role: "Desarrolladora Frontend (React.js)",
      repositoryUrl: "https://github.com/octocat/Spoon-Knife",
      deploymentUrl: "https://semilladigital.org",
      experienceMonths: 3
    }
  });
  await ratings.create({
    projectId: webFundacion,
    studentId: ana.id,
    organizationId: semilla.id,
    score: 5,
    comment: "La fundación siempre respondió rápido y me dio retroalimentación clara."
  });

  await finishProject(pool, projects, applications, evaluations, services, {
    projectId: rediseno,
    student: carlos,
    days: 240,
    message: "Tengo experiencia en Figma y React. Me encantaría rediseñar la app.",
    evidence: "https://github.com/octocat/Hello-World",
    evaluation: {
      score: 4,
      comment: "Excelente propuesta de diseño, muy buen manejo de accesibilidad. Puede mejorar en estimar tiempos.",
      role: "Desarrollador Frontend (React.js)",
      repositoryUrl: "https://github.com/octocat/Hello-World",
      deploymentUrl: "https://techsolutions.co",
      experienceMonths: 6
    }
  });

  console.log("Datos de demostración creados.");
  console.log("Administrador:", adminEmail, "/", adminPassword);
  console.log("Organización:", "org@del-aula.local", "/", PASSWORD);
  console.log("Estudiante:", "estudiante@udea.edu.co", "/", PASSWORD);
  console.log("Reclutador:", "reclutador@techcolombia.co", "/", PASSWORD);
}

async function createStudent(
  users: UserRepository,
  passwordHash: string,
  data: {
    name: string;
    email: string;
    university: string;
    career: string;
    semester: number;
    skills: string[];
    bio?: string;
    location?: string;
    githubUrl?: string;
    availabilityHours: number;
  }
) {
  const user = await users.createStudent({ ...data, passwordHash });
  await users.updateStudentProfile(user.id, data);
  return user;
}

async function createProject(
  projects: ProjectRepository,
  organizationId: string,
  input: CreateProjectInput,
  status: "Publicado" | "Borrador"
) {
  const project = await projects.create(organizationId, input);
  if (status === "Publicado") {
    await projects.updateStatus(project.id, "Publicado");
  }
  return project.id;
}

async function finishProject(
  pool: Pool,
  projects: ProjectRepository,
  applications: ApplicationRepository,
  evaluations: EvaluationRepository,
  services: ReturnType<typeof buildServices>,
  data: {
    projectId: string;
    student: UserRecord;
    days: number;
    message: string;
    evidence: string;
    evaluation: {
      score: number;
      comment: string;
      role: string;
      repositoryUrl: string;
      deploymentUrl: string;
      experienceMonths: number;
    };
  }
) {
  const application = await applications.create({
    projectId: data.projectId,
    studentId: data.student.id,
    message: data.message,
    matchingScore: 100
  });
  await applications.updateStatus(application.id, "Aceptada");
  await pool.query(
    `UPDATE projects SET status = 'En Proceso', assigned_student_id = $2,
            started_at = now() - make_interval(days => $3) WHERE id = $1`,
    [data.projectId, data.student.id, data.days]
  );
  for (const milestone of await projects.getMilestones(data.projectId)) {
    await projects.updateMilestone(milestone.id, {
      status: "Completado",
      evidenceUrl: data.evidence,
      completedAt: new Date(milestone.dueDate),
      completedBy: data.student.id
    });
  }

  await withTransaction(pool, async (client) => {
    await evaluations.create({ projectId: data.projectId, studentId: data.student.id, ...data.evaluation }, client);
    await projects.updateStatus(data.projectId, "Finalizado", client);
    const certificate = await services.certificates.issueForProject(client, {
      projectId: data.projectId,
      studentId: data.student.id,
      role: data.evaluation.role,
      repositoryUrl: data.evaluation.repositoryUrl,
      deploymentUrl: data.evaluation.deploymentUrl,
      experienceMonths: data.evaluation.experienceMonths
    });
    await client.query(
      "INSERT INTO notifications (user_id, type, payload) VALUES ($1, 'CERTIFICATE_ISSUED', $2::jsonb)",
      [data.student.id, JSON.stringify({ projectId: data.projectId, certificateId: certificate.id })]
    );
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
