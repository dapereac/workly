import type { Request } from "express";

export type Role = "Estudiante" | "Organizacion" | "Reclutador" | "Administrador";

export type ProjectStatus =
  | "Borrador"
  | "Publicado"
  | "En Proceso"
  | "Finalizado"
  | "Cancelado";

export type ApplicationStatus = "Pendiente" | "Aceptada" | "Rechazada" | "Retirada";

export type MilestoneStatus = "Pendiente" | "En Revisión" | "Completado";

export type CertificateStatus = "Vigente" | "Revocado";

export type VerificationStatus = "Pendiente" | "Verificado" | "Rechazado";

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthUser;
  id: string;
}
