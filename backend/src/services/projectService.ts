import { AUDIT_ACTIONS } from "../domain/constants";
import { getMatchingStrategy, sortCandidates } from "../domain/matching";
import { assertProjectTransition, isProjectPublic } from "../domain/stateMachine";
import { AppError } from "../errors";
import type { OrganizationProfile, StudentProfile } from "../repositories/userRepository";
import { UserRepository } from "../repositories/userRepository";
import {
  ProjectRepository,
  type CreateProjectInput,
  type ProjectRecord,
  type ProjectSummary
} from "../repositories/projectRepository";
import { AuditRepository } from "../repositories/auditRepository";
import { businessMetrics } from "../metrics";
import { paginationMeta } from "../utils/http";
import type { AuthUser, ProjectStatus } from "../types";

export interface ProjectListQuery {
  page: number;
  limit: number;
  q?: string;
  technology?: string;
  status?: ProjectStatus;
  category?: string;
  difficulty?: string;
  modality?: string;
  organizationType?: string;
}

export class ProjectService {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly users: UserRepository,
    private readonly audit: AuditRepository
  ) {}

  async create(actor: AuthUser, input: CreateProjectInput): Promise<ProjectRecord> {
    if (actor.role !== "Organizacion") {
      throw AppError.forbidden("Solo una organización puede publicar retos");
    }
    this.assertFutureMilestones(input);

    const project = await this.projects.create(actor.id, input);
    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.PROJECT_CREATED,
      entity: "project",
      entityId: project.id,
      metadata: { title: project.title, milestones: project.milestones.length }
    });
    return project;
  }

  async updateDraft(actor: AuthUser, projectId: string, input: CreateProjectInput): Promise<ProjectRecord> {
    const project = await this.requireProject(projectId);
    this.assertOwner(actor, project);
    if (project.status !== "Borrador") {
      throw AppError.conflict("Solo se pueden editar retos en estado Borrador");
    }
    this.assertFutureMilestones(input);

    const updated = await this.projects.updateDraft(projectId, input);
    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.PROJECT_UPDATED,
      entity: "project",
      entityId: projectId
    });
    return updated;
  }

  async publish(actor: AuthUser, projectId: string): Promise<ProjectRecord> {
    const project = await this.requireProject(projectId);
    this.assertOwner(actor, project);

    if (project.status !== "Borrador") {
      throw AppError.conflict(`El proyecto está en estado ${project.status}`);
    }
    if (project.milestones.length === 0) {
      throw AppError.conflict("El proyecto debe tener al menos un hito");
    }

    const profile = await this.users.getProfileById(actor.id);
    const organization = profile?.profile as OrganizationProfile | null;
    if (!organization || organization.verificationStatus !== "Verificado") {
      throw AppError.forbidden(
        "La organización debe estar verificada para publicar retos. Mientras tanto puedes guardarlo como borrador."
      );
    }

    assertProjectTransition(project.status, "Publicado");
    const updated = await this.projects.publish(projectId, actor.id);
    if (!updated) {
      throw AppError.conflict("No se pudo publicar el proyecto");
    }

    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.PROJECT_PUBLISHED,
      entity: "project",
      entityId: projectId
    });
    businessMetrics.projectsPublished.inc();
    return updated;
  }

  async cancel(actor: AuthUser, projectId: string): Promise<ProjectRecord> {
    const project = await this.requireProject(projectId);
    this.assertOwner(actor, project);
    assertProjectTransition(project.status, "Cancelado");
    const updated = await this.projects.updateStatus(projectId, "Cancelado");
    if (!updated) {
      throw AppError.conflict("No se pudo cancelar el proyecto");
    }
    await this.audit.record({
      actorId: actor.id,
      action: AUDIT_ACTIONS.PROJECT_CANCELLED,
      entity: "project",
      entityId: projectId
    });
    return updated;
  }

  async listCatalog(query: ProjectListQuery): Promise<{
    items: ProjectSummary[];
    meta: ReturnType<typeof paginationMeta>;
  }> {
    const { items, total } = await this.projects.list({
      status: "Publicado",
      technology: query.technology,
      category: query.category,
      difficulty: query.difficulty,
      modality: query.modality,
      organizationType: query.organizationType,
      q: query.q,
      page: query.page,
      limit: query.limit
    });
    return { items, meta: paginationMeta(query.page, query.limit, total) };
  }

  async get(actor: AuthUser | undefined, projectId: string): Promise<ProjectRecord> {
    const project = await this.requireProject(projectId);
    if (isProjectPublic(project.status)) {
      return project;
    }
    if (
      actor &&
      (actor.role === "Administrador" ||
        actor.id === project.organizationId ||
        actor.id === project.assignedStudentId)
    ) {
      return project;
    }
    throw AppError.notFound("Proyecto no encontrado");
  }

  async listMine(
    actor: AuthUser,
    query: ProjectListQuery
  ): Promise<{ items: ProjectSummary[]; meta: ReturnType<typeof paginationMeta> }> {
    const filters = {
      page: query.page,
      limit: query.limit,
      status: query.status,
      technology: query.technology,
      q: query.q
    };

    if (actor.role === "Organizacion") {
      const result = await this.projects.list({ ...filters, organizationId: actor.id });
      return {
        items: result.items,
        meta: paginationMeta(query.page, query.limit, result.total)
      };
    }
    if (actor.role === "Estudiante") {
      const result = await this.projects.list({ ...filters, studentId: actor.id });
      return {
        items: result.items,
        meta: paginationMeta(query.page, query.limit, result.total)
      };
    }
    if (actor.role === "Administrador") {
      const result = await this.projects.list(filters);
      return {
        items: result.items,
        meta: paginationMeta(query.page, query.limit, result.total)
      };
    }
    throw AppError.forbidden("El rol no tiene proyectos asociados");
  }

  async matches(
    actor: AuthUser,
    projectId: string,
    page: number,
    limit: number,
    strategyName?: string
  ): Promise<{
    items: Array<{
      studentId: string;
      name: string;
      university: string;
      career: string;
      semester: number;
      skills: string[];
      availabilityHours: number;
      githubUrl: string | null;
      matchingScore: number;
    }>;
    meta: ReturnType<typeof paginationMeta>;
    requiredTechnologies: string[];
  }> {
    const project = await this.requireProject(projectId);
    this.assertOwner(actor, project);

    const strategy = getMatchingStrategy(strategyName);
    const students = await this.users.listStudents();
    const scored = sortCandidates(
      students.map((student) => {
        const profile = student.profile as StudentProfile;
        return {
          studentId: student.id,
          name: student.name,
          university: profile.university,
          career: profile.career,
          semester: profile.semester,
          skills: profile.skills,
          availabilityHours: profile.availabilityHours,
          githubUrl: profile.githubUrl,
          matchingScore: strategy.calcular(profile, project.technologies)
        };
      })
    );

    const start = (page - 1) * limit;
    return {
      items: scored.slice(start, start + limit),
      meta: paginationMeta(page, limit, scored.length),
      requiredTechnologies: project.technologies
    };
  }

  private assertFutureMilestones(input: CreateProjectInput) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    for (const milestone of input.milestones) {
      if (new Date(`${milestone.dueDate}T00:00:00.000Z`) <= today) {
        throw AppError.validation("Las fechas límite de los hitos deben ser futuras", {
          milestone: milestone.description
        });
      }
    }
  }

  private async requireProject(projectId: string): Promise<ProjectRecord> {
    const project = await this.projects.findById(projectId);
    if (!project) {
      throw AppError.notFound("Proyecto no encontrado");
    }
    return project;
  }

  private assertOwner(actor: AuthUser, project: ProjectRecord): void {
    if (actor.role === "Administrador") {
      return;
    }
    if (project.organizationId !== actor.id) {
      throw AppError.forbidden("El proyecto pertenece a otra organización");
    }
  }
}
