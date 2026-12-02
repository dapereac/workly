import { z } from "zod";
import { isGitHubUrl, isHttpsUrl } from "../domain/url";
import { CATEGORIES, DIFFICULTIES, MODALITIES, ORGANIZATION_TYPES } from "../domain/constants";
import { useSpanishErrors } from "./errorMap";

useSpanishErrors();

const email = z.string().trim().email().max(254);
const password = z.string().min(8).max(128);
const name = z.string().trim().min(2).max(120);
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato esperado YYYY-MM-DD");

const optionalText = (max: number) =>
  z.string().trim().max(max).nullish().transform((value) => value || null);

const optionalUrl = z
  .union([z.literal(""), z.string().trim().url("Debe ser una URL válida (https://...)").max(300)])
  .nullish()
  .transform((value) => value || null);

const stringList = (min: number, max: number) =>
  z
    .array(z.string().trim().min(1).max(60))
    .min(min)
    .max(max)
    .transform((values) => Array.from(new Set(values.map((value) => value.trim()))));

export const registerStudentSchema = z.object({
  name,
  email,
  password,
  university: z.string().trim().min(2).max(160),
  career: z.string().trim().min(2).max(160),
  semester: z.number().int().min(1).max(12),
  skills: stringList(1, 30)
});

export const registerOrganizationSchema = z.object({
  name,
  email,
  password,
  nit: z.string().trim().regex(/^\d{6,15}-?\d?$/, "NIT inválido"),
  sector: z.string().trim().min(2).max(120),
  organizationType: z.enum(["Microempresa", "Fundación", "PYME", "Otro"])
});

export const registerRecruiterSchema = z.object({
  name,
  email,
  password,
  company: z.string().trim().min(2).max(160),
  position: z.string().trim().min(2).max(120)
});

export const bootstrapAdminSchema = z.object({
  name,
  email,
  password
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128)
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(20).max(512)
});

export const createProjectSchema = z
  .object({
    title: z.string().trim().min(5).max(140),
    description: z.string().trim().min(20).max(5_000),
    technologies: stringList(1, 20),
    category: z.enum(CATEGORIES).default("Desarrollo Web"),
    modality: z.enum(MODALITIES).default("Remoto"),
    difficulty: z.enum(DIFFICULTIES).default("Intermedio"),
    payment: z.number().int().min(0).max(100_000_000).nullish(),
    startDate: dateString.nullish(),
    endDate: dateString.nullish(),
    milestones: z
      .array(
        z.object({
          description: z.string().trim().min(5).max(500),
          dueDate: dateString
        })
      )
      .min(1)
      .max(20)
  })
  .refine(
    (value) =>
      !value.startDate ||
      !value.endDate ||
      new Date(value.startDate) <= new Date(value.endDate),
    { message: "La fecha de fin debe ser posterior a la de inicio", path: ["endDate"] }
  );

export const applySchema = z.object({
  message: z.string().trim().min(20).max(2_000)
});

export const completeMilestoneSchema = z.object({
  evidenceUrl: z
    .string()
    .trim()
    .url()
    .refine(isGitHubUrl, "La evidencia debe ser una URL de GitHub (repositorio, rama o pull request)")
});

export const reopenMilestoneSchema = z.object({
  reason: z.string().trim().min(5).max(500)
});

export const evaluationSchema = z.object({
  score: z.number().int().min(1).max(5),
  comment: z.string().trim().min(10).max(2_000),
  role: z.string().trim().min(3).max(100),
  repositoryUrl: z
    .string()
    .trim()
    .url()
    .refine(isGitHubUrl, "repositoryUrl debe ser una URL de GitHub"),
  deploymentUrl: z
    .string()
    .trim()
    .url()
    .refine(isHttpsUrl, "deploymentUrl debe usar HTTPS")
    .nullish(),
  experienceMonths: z.number().int().min(0).max(120)
});

export const verifyOrganizationSchema = z.object({
  status: z.enum(["Verificado", "Rechazado"])
});

export const revokeCertificateSchema = z.object({
  reason: z.string().trim().min(5).max(500)
});

export const updateStudentProfileSchema = z.object({
  name,
  university: z.string().trim().min(2).max(160),
  career: z.string().trim().min(2).max(160),
  semester: z.number().int().min(1).max(12),
  skills: stringList(1, 30),
  bio: optionalText(1000),
  location: optionalText(120),
  githubUrl: optionalUrl,
  linkedinUrl: optionalUrl,
  portfolioUrl: optionalUrl,
  availabilityHours: z.number().int().min(1).max(60)
});

export const updateOrganizationProfileSchema = z.object({
  name,
  sector: z.string().trim().min(2).max(120),
  organizationType: z.enum(ORGANIZATION_TYPES),
  description: optionalText(1500),
  website: optionalUrl,
  location: optionalText(120)
});

export const updateRecruiterProfileSchema = z.object({
  name,
  company: z.string().trim().min(2).max(160),
  position: z.string().trim().min(2).max(120)
});

export const changePlanSchema = z.object({
  plan: z.enum(["Gratuito", "Premium", "Destacado"])
});

export const ratingSchema = z.object({
  score: z.number().int().min(1).max(5),
  comment: z.string().trim().min(10).max(1000)
});

export const adminListQuerySchema = z.object({
  status: z.enum(["Pendiente", "Verificado", "Rechazado"]).optional()
});

export const downloadQuerySchema = z.object({
  formato: z.enum(["pdf", "json"]).default("pdf")
});

export const qrQuerySchema = z.object({
  texto: z.string().min(1).max(500)
});

export const recruiterIdParamsSchema = z.object({
  recruiterId: z.string().uuid()
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  q: z.string().trim().max(200).optional(),
  technology: z.string().trim().max(60).optional(),
  skill: z.string().trim().max(60).optional(),
  status: z.enum(["Borrador", "Publicado", "En Proceso", "Finalizado", "Cancelado"]).optional(),
  category: z.enum(CATEGORIES).optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
  modality: z.enum(MODALITIES).optional(),
  organizationType: z.enum(ORGANIZATION_TYPES).optional(),
  strategy: z.enum(["habilidades", "disponibilidad"]).optional()
});

export const auditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  action: z.string().trim().max(80).optional(),
  entity: z.string().trim().max(80).optional(),
  actorId: z.string().uuid().optional()
});

export const projectIdParamsSchema = z.object({
  projectId: z.string().uuid()
});

export const applicationIdParamsSchema = z.object({
  applicationId: z.string().uuid()
});

export const milestoneIdParamsSchema = z.object({
  milestoneId: z.string().uuid()
});

export const certificateIdParamsSchema = z.object({
  certificateId: z.string().uuid()
});

export const qrCodeParamsSchema = z.object({
  qrCode: z.string().min(5).max(120)
});

export const organizationIdParamsSchema = z.object({
  organizationId: z.string().uuid()
});

export const applicationStatusQuerySchema = z.object({
  status: z.enum(["Pendiente", "Aceptada", "Rechazada", "Retirada"]).optional()
});
