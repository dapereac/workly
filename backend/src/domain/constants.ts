import type {
  ApplicationStatus,
  CertificateStatus,
  MilestoneStatus,
  ProjectStatus,
  Role,
  VerificationStatus
} from "../types";

export const ROLES: Role[] = ["Estudiante", "Organizacion", "Reclutador", "Administrador"];

export const PROJECT_STATUSES: ProjectStatus[] = [
  "Borrador",
  "Publicado",
  "En Proceso",
  "Finalizado",
  "Cancelado"
];

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  "Pendiente",
  "Aceptada",
  "Rechazada",
  "Retirada"
];

export const MILESTONE_STATUSES: MilestoneStatus[] = [
  "Pendiente",
  "En Revisión",
  "Completado"
];

export const CERTIFICATE_STATUSES: CertificateStatus[] = ["Vigente", "Revocado"];

export const VERIFICATION_STATUSES: VerificationStatus[] = [
  "Pendiente",
  "Verificado",
  "Rechazado"
];

export const AUDIT_ACTIONS = {
  USER_REGISTERED: "USER_REGISTERED",
  LOGIN_SUCCEEDED: "LOGIN_SUCCEEDED",
  LOGIN_FAILED: "LOGIN_FAILED",
  TOKEN_REFRESHED: "TOKEN_REFRESHED",
  LOGOUT: "LOGOUT",
  PROJECT_CREATED: "PROJECT_CREATED",
  PROJECT_PUBLISHED: "PROJECT_PUBLISHED",
  PROJECT_CANCELLED: "PROJECT_CANCELLED",
  APPLICATION_CREATED: "APPLICATION_CREATED",
  APPLICATION_ACCEPTED: "APPLICATION_ACCEPTED",
  APPLICATION_REJECTED: "APPLICATION_REJECTED",
  APPLICATION_WITHDRAWN: "APPLICATION_WITHDRAWN",
  MILESTONE_COMPLETED: "MILESTONE_COMPLETED",
  MILESTONE_REOPENED: "MILESTONE_REOPENED",
  EVALUATION_REGISTERED: "EVALUATION_REGISTERED",
  CERTIFICATE_ISSUED: "CERTIFICATE_ISSUED",
  CERTIFICATE_VERIFIED: "CERTIFICATE_VERIFIED",
  CERTIFICATE_REVOKED: "CERTIFICATE_REVOKED",
  ORGANIZATION_VERIFIED: "ORGANIZATION_VERIFIED",
  RECRUITER_VERIFIED: "RECRUITER_VERIFIED",
  PROJECT_UPDATED: "PROJECT_UPDATED",
  MILESTONE_APPROVED: "MILESTONE_APPROVED",
  EXPERIENCE_RATED: "EXPERIENCE_RATED",
  PROFILE_UPDATED: "PROFILE_UPDATED",
  PLAN_CHANGED: "PLAN_CHANGED",
  ACCOUNT_LOCKED: "ACCOUNT_LOCKED"
} as const;

export const CATEGORIES = ["Desarrollo Web", "Datos", "Diseño UI/UX", "Automatización", "Móvil"] as const;
export const MODALITIES = ["Remoto", "Híbrido", "Presencial"] as const;
export const DIFFICULTIES = ["Principiante", "Intermedio", "Avanzado"] as const;
export const ORGANIZATION_TYPES = ["Microempresa", "Fundación", "PYME", "Otro"] as const;

export const STUDENT_PLANS = ["Gratuito", "Premium"] as const;
export const ORGANIZATION_PLANS = ["Gratuito", "Destacado"] as const;

export const MAX_LOGIN_ATTEMPTS = 5;
export const LOCK_MINUTES = 15;

export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;
