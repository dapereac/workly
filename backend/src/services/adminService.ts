import { AUDIT_ACTIONS } from "../domain/constants";
import { AppError } from "../errors";
import { UserRepository } from "../repositories/userRepository";
import { ProjectRepository } from "../repositories/projectRepository";
import { ApplicationRepository } from "../repositories/applicationRepository";
import { EvaluationRepository } from "../repositories/evaluationRepository";
import { CertificateRepository } from "../repositories/certificateRepository";
import { AuditRepository } from "../repositories/auditRepository";
import { NotificationRepository } from "../repositories/notificationRepository";
import { paginationMeta } from "../utils/http";
import type { AuthUser } from "../types";

export class AdminService {
  constructor(
    private readonly users: UserRepository,
    private readonly projects: ProjectRepository,
    private readonly applications: ApplicationRepository,
    private readonly evaluations: EvaluationRepository,
    private readonly certificates: CertificateRepository,
    private readonly audit: AuditRepository,
    private readonly notifications: NotificationRepository
  ) {}

  async verifyOrganization(
    actor: AuthUser,
    organizationId: string,
    status: "Verificado" | "Rechazado"
  ) {
    if (actor.role !== "Administrador") {
      throw AppError.forbidden("Solo un administrador puede verificar organizaciones");
    }
    const user = await this.users.findById(organizationId);
    if (!user || user.role !== "Organizacion") {
      throw AppError.notFound("Organización no encontrada");
    }

    const profile = await this.users.verifyOrganization(organizationId, status, actor.id);
    if (!profile) {
      throw AppError.notFound("Perfil de organización no encontrado");
    }

    await this.notifications.create({
      userId: organizationId,
      type: "ACCOUNT_VERIFIED",
      payload: { status }
    });
    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.ORGANIZATION_VERIFIED,
      entity: "organization",
      entityId: organizationId,
      metadata: { status }
    });
    return { organizationId, ...profile };
  }

  async listAccounts(role: "Organizacion" | "Reclutador", status?: "Pendiente" | "Verificado" | "Rechazado") {
    const users = await this.users.listByRole(role, status);
    return users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      profile: user.profile
    }));
  }

  async verifyRecruiter(actor: AuthUser, recruiterId: string, status: "Verificado" | "Rechazado") {
    const user = await this.users.findById(recruiterId);
    if (!user || user.role !== "Reclutador") {
      throw AppError.notFound("Reclutador no encontrado");
    }
    await this.users.verifyRecruiter(recruiterId, status, actor.id);
    await this.notifications.create({
      userId: recruiterId,
      type: "ACCOUNT_VERIFIED",
      payload: { status }
    });
    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.RECRUITER_VERIFIED,
      entity: "recruiter",
      entityId: recruiterId,
      metadata: { status }
    });
    return { recruiterId, verificationStatus: status };
  }

  async metrics() {
    const [
      usersByRole,
      projectsByStatus,
      applications,
      evaluations,
      certificatesByStatus,
      auditEvents,
      totalUsers,
      totalCertificates
    ] = await Promise.all([
      this.users.countByRole(),
      this.projects.countByStatus(),
      this.applications.countAll(),
      this.evaluations.countAll(),
      this.certificates.countByStatus(),
      this.audit.countAll(),
      this.users.countAll(),
      this.certificates.countAll()
    ]);

    return {
      users: {
        total: totalUsers,
        students: usersByRole.Estudiante ?? 0,
        organizations: usersByRole.Organizacion ?? 0,
        recruiters: usersByRole.Reclutador ?? 0,
        admins: usersByRole.Administrador ?? 0
      },
      projects: {
        draft: projectsByStatus.Borrador ?? 0,
        published: projectsByStatus.Publicado ?? 0,
        inProgress: projectsByStatus["En Proceso"] ?? 0,
        finished: projectsByStatus.Finalizado ?? 0,
        cancelled: projectsByStatus.Cancelado ?? 0
      },
      applications,
      evaluations,
      certificates: {
        total: totalCertificates,
        valid: certificatesByStatus.Vigente ?? 0,
        revoked: certificatesByStatus.Revocado ?? 0
      },
      auditEvents
    };
  }

  async listAudit(query: {
    page: number;
    limit: number;
    action?: string;
    entity?: string;
    actorId?: string;
  }) {
    const { items, total } = await this.audit.list(query);
    return { items, meta: paginationMeta(query.page, query.limit, total) };
  }
}
