import { AUDIT_ACTIONS } from "../domain/constants";
import { AppError } from "../errors";
import { ProjectRepository } from "../repositories/projectRepository";
import { AuditRepository } from "../repositories/auditRepository";
import { NotificationRepository } from "../repositories/notificationRepository";
import type { GitHubFacade } from "../integrations/githubFacade";
import type { AuthUser } from "../types";

export class MilestoneService {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly audit: AuditRepository,
    private readonly notifications: NotificationRepository,
    private readonly github: GitHubFacade
  ) {}

  async list(actor: AuthUser, projectId: string) {
    const project = await this.projects.findById(projectId);
    if (!project) {
      throw AppError.notFound("Proyecto no encontrado");
    }
    const isOwner = project.organizationId === actor.id;
    const isAssigned = project.assignedStudentId === actor.id;
    if (actor.role !== "Administrador" && !isOwner && !isAssigned) {
      throw AppError.forbidden("No tiene acceso a los hitos de este proyecto");
    }
    return project.milestones;
  }

  async complete(actor: AuthUser, milestoneId: string, evidenceUrl: string) {
    const milestone = await this.projects.findMilestoneById(milestoneId);
    if (!milestone) {
      throw AppError.notFound("Hito no encontrado");
    }
    if (milestone.assignedStudentId !== actor.id) {
      throw AppError.forbidden("Solo el estudiante asignado puede completar el hito");
    }
    if (milestone.projectStatus !== "En Proceso") {
      throw AppError.conflict("El proyecto no está en proceso");
    }
    if (milestone.status === "Completado") {
      throw AppError.conflict("El hito ya está completado");
    }

    const check = await this.github.validarRepositorio(evidenceUrl);
    if (check === "no_existe") {
      throw AppError.validation("El repositorio de GitHub no existe o es privado. Revisa el enlace.");
    }
    const pending = check === "sin_respuesta";

    const updated = await this.projects.updateMilestone(milestoneId, {
      status: pending ? "En Revisión" : "Completado",
      evidenceUrl,
      completedAt: pending ? null : new Date(),
      completedBy: pending ? null : actor.id,
      reviewComment: pending
        ? "GitHub no respondió al validar el enlace. La evidencia quedó guardada; puedes reintentar o la organización puede aprobarla."
        : null
    });
    if (!updated) {
      throw AppError.internal("No se pudo actualizar el hito");
    }

    await this.notifications.create({
      userId: milestone.organizationId,
      type: "MILESTONE_COMPLETED",
      payload: { milestoneId, projectId: milestone.projectId, studentId: actor.id }
    });

    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.MILESTONE_COMPLETED,
      entity: "milestone",
      entityId: milestoneId,
      metadata: { projectId: milestone.projectId, evidenceUrl }
    });
    return updated;
  }

  async reopen(actor: AuthUser, milestoneId: string, reason: string) {
    const milestone = await this.projects.findMilestoneById(milestoneId);
    if (!milestone) {
      throw AppError.notFound("Hito no encontrado");
    }
    if (actor.role !== "Administrador" && milestone.organizationId !== actor.id) {
      throw AppError.forbidden("Solo la organización puede reabrir el hito");
    }
    if (milestone.status !== "Completado") {
      throw AppError.conflict("Solo se puede reabrir un hito completado");
    }

    const updated = await this.projects.updateMilestone(milestoneId, {
      status: "En Revisión",
      evidenceUrl: milestone.evidenceUrl,
      completedAt: null,
      completedBy: null,
      reviewComment: reason
    });
    if (!updated) {
      throw AppError.internal("No se pudo reabrir el hito");
    }

    await this.notifications.create({
      userId: milestone.assignedStudentId ?? milestone.organizationId,
      type: "MILESTONE_REOPENED",
      payload: { milestoneId, projectId: milestone.projectId, reason }
    });

    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.MILESTONE_REOPENED,
      entity: "milestone",
      entityId: milestoneId,
      metadata: { projectId: milestone.projectId, reason }
    });
    return updated;
  }

  async approve(actor: AuthUser, milestoneId: string) {
    const milestone = await this.projects.findMilestoneById(milestoneId);
    if (!milestone) {
      throw AppError.notFound("Hito no encontrado");
    }
    if (actor.role !== "Administrador" && milestone.organizationId !== actor.id) {
      throw AppError.forbidden("Solo la organización puede aprobar el hito");
    }
    if (milestone.status !== "En Revisión" || !milestone.evidenceUrl) {
      throw AppError.conflict("Solo se puede aprobar un hito en revisión que tenga evidencia");
    }

    const updated = await this.projects.updateMilestone(milestoneId, {
      status: "Completado",
      evidenceUrl: milestone.evidenceUrl,
      completedAt: new Date(),
      completedBy: milestone.assignedStudentId,
      reviewComment: null
    });

    if (milestone.assignedStudentId) {
      await this.notifications.create({
        userId: milestone.assignedStudentId,
        type: "MILESTONE_APPROVED",
        payload: { milestoneId, projectId: milestone.projectId }
      });
    }
    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.MILESTONE_APPROVED,
      entity: "milestone",
      entityId: milestoneId,
      metadata: { projectId: milestone.projectId }
    });
    return updated;
  }
}
