import type { Pool } from "pg";
import { withTransaction } from "../db/pool";
import { AUDIT_ACTIONS } from "../domain/constants";
import { AppError } from "../errors";
import { EvaluationRepository, type EvaluationRecord } from "../repositories/evaluationRepository";
import { ProjectRepository } from "../repositories/projectRepository";
import { AuditRepository } from "../repositories/auditRepository";
import { NotificationRepository } from "../repositories/notificationRepository";
import { RatingRepository } from "../repositories/ratingRepository";
import { businessMetrics } from "../metrics";
import { CertificateService } from "./certificateService";
import type { CertificateRecord } from "../repositories/certificateRepository";
import type { AuthUser } from "../types";

export interface EvaluationInput {
  score: number;
  comment: string;
  role: string;
  repositoryUrl: string;
  deploymentUrl?: string | null;
  experienceMonths: number;
}

export interface EvaluationResult {
  evaluation: EvaluationRecord;
  certificate: CertificateRecord;
  idempotent: boolean;
}

export class EvaluationService {
  constructor(
    private readonly pool: Pool,
    private readonly projects: ProjectRepository,
    private readonly evaluations: EvaluationRepository,
    private readonly certificates: CertificateService,
    private readonly audit: AuditRepository,
    private readonly notifications: NotificationRepository,
    private readonly ratings: RatingRepository
  ) {}

  async evaluate(
    actor: AuthUser,
    projectId: string,
    input: EvaluationInput
  ): Promise<EvaluationResult> {
    const project = await this.projects.findById(projectId);
    if (!project) {
      throw AppError.notFound("Proyecto no encontrado");
    }
    if (actor.role !== "Administrador" && project.organizationId !== actor.id) {
      throw AppError.forbidden("El proyecto pertenece a otra organización");
    }

    if (project.status === "Finalizado") {
      const existingEvaluation = await this.evaluations.findByProject(projectId);
      const existingCertificate = await this.certificates.findRecordByProject(projectId);
      if (existingEvaluation && existingCertificate) {
        return {
          evaluation: existingEvaluation,
          certificate: existingCertificate,
          idempotent: true
        };
      }
      throw AppError.conflict("El proyecto ya está finalizado");
    }

    if (project.status !== "En Proceso") {
      throw AppError.conflict(`El proyecto está en estado ${project.status}`);
    }
    if (!project.assignedStudentId) {
      throw AppError.conflict("El proyecto no tiene un estudiante asignado");
    }
    if (await this.evaluations.findByProject(projectId)) {
      throw AppError.conflict("El proyecto ya tiene una evaluación registrada");
    }
    if (!(await this.projects.allMilestonesCompleted(projectId))) {
      throw AppError.conflict("Todos los hitos deben estar completados antes de evaluar");
    }

    try {
      return await withTransaction(this.pool, async (client) => {
        const evaluation = await this.evaluations.create(
          {
            projectId,
            studentId: project.assignedStudentId as string,
            score: input.score,
            comment: input.comment,
            role: input.role,
            repositoryUrl: input.repositoryUrl,
            deploymentUrl: input.deploymentUrl ?? null,
            experienceMonths: input.experienceMonths
          },
          client
        );

        await this.projects.updateStatus(projectId, "Finalizado", client);

        const certificate = await this.certificates.issueForProject(client, {
          projectId,
          studentId: project.assignedStudentId as string,
          role: input.role,
          repositoryUrl: input.repositoryUrl,
          deploymentUrl: input.deploymentUrl ?? null,
          experienceMonths: input.experienceMonths
        });

        await this.notifications.create(
          {
            userId: project.assignedStudentId as string,
            type: "CERTIFICATE_ISSUED",
            payload: {
              projectId,
              certificateId: certificate.id,
              qrCode: certificate.qrCode
            }
          },
          client
        );

        await this.audit.record(
          {
            actorId: actor.id,
            action: AUDIT_ACTIONS.EVALUATION_REGISTERED,
            entity: "evaluation",
            entityId: evaluation.id,
            metadata: { projectId, score: input.score }
          },
          client
        );
        await this.audit.record(
          {
            actorId: actor.id,
            action: AUDIT_ACTIONS.CERTIFICATE_ISSUED,
            entity: "certificate",
            entityId: certificate.id,
            metadata: { projectId, qrCode: certificate.qrCode, hash: certificate.hash }
          },
          client
        );

        businessMetrics.evaluationsRegistered.inc();
        businessMetrics.certificatesIssued.inc();

        return { evaluation, certificate, idempotent: false };
      });
    } catch (error) {
      if ((error as { code?: string }).code === "23505") {
        const evaluation = await this.evaluations.findByProject(projectId);
        const certificate = await this.certificates.findRecordByProject(projectId);
        if (evaluation && certificate) {
          return { evaluation, certificate, idempotent: true };
        }
      }
      throw error;
    }
  }

  async getProjectCertificate(actor: AuthUser, projectId: string) {
    const project = await this.projects.findById(projectId);
    if (!project) {
      throw AppError.notFound("Proyecto no encontrado");
    }
    if (
      actor.role !== "Administrador" &&
      actor.id !== project.organizationId &&
      actor.id !== project.assignedStudentId
    ) {
      throw AppError.forbidden("No tiene acceso al certificado del proyecto");
    }
    const certificate = await this.certificates.findRecordByProject(projectId);
    if (!certificate) {
      throw AppError.notFound("El proyecto no tiene certificado");
    }
    return this.certificates.present(certificate);
  }

  async getEvaluation(actor: AuthUser, projectId: string) {
    const project = await this.projects.findById(projectId);
    if (!project) {
      throw AppError.notFound("Proyecto no encontrado");
    }
    const isParticipant =
      actor.role === "Administrador" ||
      actor.id === project.organizationId ||
      actor.id === project.assignedStudentId;
    if (!isParticipant) {
      throw AppError.forbidden("No tiene acceso a la evaluación del proyecto");
    }
    return {
      evaluation: await this.evaluations.findByProject(projectId),
      rating: await this.ratings.findByProject(projectId)
    };
  }

  async rateExperience(actor: AuthUser, projectId: string, input: { score: number; comment: string }) {
    const project = await this.projects.findById(projectId);
    if (!project) {
      throw AppError.notFound("Proyecto no encontrado");
    }
    if (project.assignedStudentId !== actor.id) {
      throw AppError.forbidden("Solo el estudiante asignado puede calificar la experiencia");
    }
    if (project.status !== "Finalizado") {
      throw AppError.conflict("Podrás calificar la experiencia cuando el proyecto esté finalizado");
    }
    if (await this.ratings.findByProject(projectId)) {
      throw AppError.conflict("Ya calificaste la experiencia de este proyecto");
    }

    const rating = await this.ratings.create({
      projectId,
      studentId: actor.id,
      organizationId: project.organizationId,
      score: input.score,
      comment: input.comment
    });
    await this.notifications.create({
      userId: project.organizationId,
      type: "EXPERIENCE_RATED",
      payload: { projectId, score: input.score }
    });
    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.EXPERIENCE_RATED,
      entity: "project",
      entityId: projectId,
      metadata: { score: input.score }
    });
    return rating;
  }
}
