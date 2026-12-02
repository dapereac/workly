import { AUDIT_ACTIONS } from "../domain/constants";
import { calculateMatchingScore } from "../domain/matching";
import { AppError } from "../errors";
import { ApplicationRepository } from "../repositories/applicationRepository";
import { ProjectRepository } from "../repositories/projectRepository";
import { UserRepository, type StudentProfile } from "../repositories/userRepository";
import { AuditRepository } from "../repositories/auditRepository";
import { NotificationRepository } from "../repositories/notificationRepository";
import { businessMetrics } from "../metrics";
import { paginationMeta } from "../utils/http";
import type { AuthUser } from "../types";

export class ApplicationService {
  constructor(
    private readonly applications: ApplicationRepository,
    private readonly projects: ProjectRepository,
    private readonly users: UserRepository,
    private readonly audit: AuditRepository,
    private readonly notifications: NotificationRepository
  ) {}

  async apply(actor: AuthUser, projectId: string, message: string) {
    if (actor.role !== "Estudiante") {
      throw AppError.forbidden("Solo un estudiante puede postularse");
    }
    const project = await this.projects.findById(projectId);
    if (!project) {
      throw AppError.notFound("Proyecto no encontrado");
    }
    if (project.status !== "Publicado") {
      throw AppError.conflict("El proyecto no está abierto a postulaciones");
    }

    const existing = await this.applications.findByProjectAndStudent(projectId, actor.id);
    if (existing) {
      throw AppError.conflict("Ya existe una postulación para este proyecto");
    }

    const user = await this.users.getProfileById(actor.id);
    const profile = user?.profile as StudentProfile | null;
    if (!profile || profile.skills.length === 0) {
      throw AppError.validation("Agrega al menos una habilidad a tu perfil antes de postularte");
    }
    if (project.payment && profile.subscriptionLevel !== "Premium") {
      throw AppError.forbidden("Este reto tiene apoyo económico y es solo para estudiantes Premium");
    }
    const matchingScore = calculateMatchingScore(profile?.skills ?? [], project.technologies);

    const application = await this.applications.create({
      projectId,
      studentId: actor.id,
      message,
      matchingScore
    });

    await this.notifications.create({
      userId: project.organizationId,
      type: "APPLICATION_RECEIVED",
      payload: { applicationId: application.id, projectId, studentId: actor.id }
    });

    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.APPLICATION_CREATED,
      entity: "application",
      entityId: application.id,
      metadata: { projectId, matchingScore }
    });
    businessMetrics.applicationsCreated.inc();
    return application;
  }

  async listByProject(
    actor: AuthUser,
    projectId: string,
    page: number,
    limit: number
  ) {
    const project = await this.projects.findById(projectId);
    if (!project) {
      throw AppError.notFound("Proyecto no encontrado");
    }
    if (actor.role !== "Administrador" && project.organizationId !== actor.id) {
      throw AppError.forbidden("El proyecto pertenece a otra organización");
    }
    const { items, total } = await this.applications.listByProject(projectId, page, limit);
    return { items, meta: paginationMeta(page, limit, total) };
  }

  async accept(actor: AuthUser, applicationId: string) {
    const application = await this.requireApplication(applicationId);
    if (actor.role !== "Administrador" && application.organizationId !== actor.id) {
      throw AppError.forbidden("La postulación pertenece a otra organización");
    }
    if (application.projectStatus !== "Publicado") {
      throw AppError.conflict("El proyecto ya no está abierto a postulaciones");
    }
    if (application.status !== "Pendiente") {
      throw AppError.conflict(`La postulación está en estado ${application.status}`);
    }

    const project = await this.projects.assignStudent(application.projectId, application.studentId);
    if (!project) {
      throw AppError.conflict("No se pudo asignar el proyecto al estudiante");
    }

    const updated = await this.applications.updateStatus(application.id, "Aceptada");
    const rejected = await this.applications.rejectOtherPending(
      application.projectId,
      application.id
    );

    await this.notifications.create({
      userId: application.studentId,
      type: "APPLICATION_ACCEPTED",
      payload: { applicationId: application.id, projectId: application.projectId }
    });

    businessMetrics.applicationsAccepted.inc();

    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.APPLICATION_ACCEPTED,
      entity: "application",
      entityId: application.id,
      metadata: { projectId: application.projectId, rejectedOthers: rejected }
    });
    return { application: updated, project };
  }

  async reject(actor: AuthUser, applicationId: string) {
    const application = await this.requireApplication(applicationId);
    if (actor.role !== "Administrador" && application.organizationId !== actor.id) {
      throw AppError.forbidden("La postulación pertenece a otra organización");
    }
    if (application.status !== "Pendiente") {
      throw AppError.conflict(`La postulación está en estado ${application.status}`);
    }
    const updated = await this.applications.updateStatus(application.id, "Rechazada");
    await this.notifications.create({
      userId: application.studentId,
      type: "APPLICATION_REJECTED",
      payload: { applicationId: application.id, projectId: application.projectId }
    });
    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.APPLICATION_REJECTED,
      entity: "application",
      entityId: application.id,
      metadata: { projectId: application.projectId }
    });
    return updated;
  }

  async withdraw(actor: AuthUser, applicationId: string) {
    const application = await this.requireApplication(applicationId);
    if (application.studentId !== actor.id) {
      throw AppError.forbidden("La postulación pertenece a otro estudiante");
    }
    if (application.status !== "Pendiente") {
      throw AppError.conflict(`La postulación está en estado ${application.status}`);
    }
    const updated = await this.applications.updateStatus(application.id, "Retirada");
    await this.notifications.create({
      userId: application.organizationId,
      type: "APPLICATION_WITHDRAWN",
      payload: { applicationId: application.id, projectId: application.projectId }
    });
    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.APPLICATION_WITHDRAWN,
      entity: "application",
      entityId: application.id
    });
    return updated;
  }

  async mine(actor: AuthUser, page: number, limit: number) {
    if (actor.role === "Organizacion") {
      const items = await this.applications.listByOrganization(actor.id);
      return { items, meta: paginationMeta(1, Math.max(items.length, 1), items.length) };
    }
    if (actor.role !== "Estudiante") {
      throw AppError.forbidden("Solo un estudiante tiene postulaciones");
    }
    const { items, total } = await this.applications.listByStudent(actor.id, page, limit);
    return { items, meta: paginationMeta(page, limit, total) };
  }

  private async requireApplication(applicationId: string) {
    const application = await this.applications.findById(applicationId);
    if (!application) {
      throw AppError.notFound("Postulación no encontrada");
    }
    return application;
  }
}
