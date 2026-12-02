import { AppError } from "../errors";
import type { ProjectStatus } from "../types";

const PROJECT_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  Borrador: ["Publicado", "Cancelado"],
  Publicado: ["En Proceso", "Cancelado"],
  "En Proceso": ["Finalizado", "Cancelado"],
  Finalizado: [],
  Cancelado: []
};

export function canTransitionProject(from: ProjectStatus, to: ProjectStatus): boolean {
  return PROJECT_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertProjectTransition(from: ProjectStatus, to: ProjectStatus): void {
  if (!canTransitionProject(from, to)) {
    throw AppError.conflict(
      `Transición de proyecto no permitida: ${from} → ${to}`,
      { from, to, allowed: PROJECT_TRANSITIONS[from] }
    );
  }
}

export function isProjectPublic(status: ProjectStatus): boolean {
  return status === "Publicado" || status === "En Proceso" || status === "Finalizado";
}
