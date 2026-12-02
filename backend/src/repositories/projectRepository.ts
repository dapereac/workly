import type { Pool, PoolClient } from "pg";
import { withTransaction } from "../db/pool";
import type { MilestoneStatus, ProjectStatus } from "../types";

export interface MilestoneRecord {
  id: string;
  projectId: string;
  description: string;
  dueDate: string;
  status: MilestoneStatus;
  evidenceUrl: string | null;
  completedAt: Date | null;
  completedBy: string | null;
  orderIndex: number;
  reviewComment: string | null;
}

export interface ProjectRecord {
  id: string;
  organizationId: string;
  organizationName: string;
  organizationType: string;
  organizationVerified: boolean;
  organizationFeatured: boolean;
  assignedStudentId: string | null;
  assignedStudentName: string | null;
  title: string;
  description: string;
  technologies: string[];
  category: string;
  modality: string;
  difficulty: string;
  payment: number | null;
  status: ProjectStatus;
  startDate: string | null;
  endDate: string | null;
  startedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  applicationsCount: number;
  milestones: MilestoneRecord[];
}

export interface ProjectSummary {
  id: string;
  organizationId: string;
  organizationName: string;
  organizationType: string;
  organizationFeatured: boolean;
  assignedStudentId: string | null;
  assignedStudentName: string | null;
  title: string;
  description: string;
  technologies: string[];
  category: string;
  modality: string;
  difficulty: string;
  payment: number | null;
  status: ProjectStatus;
  startDate: string | null;
  endDate: string | null;
  startedAt: Date | null;
  createdAt: Date;
  milestoneCount: number;
  completedMilestones: number;
  applicationsCount: number;
}

export interface ProjectFilters {
  status?: ProjectStatus;
  technology?: string;
  category?: string;
  difficulty?: string;
  modality?: string;
  organizationType?: string;
  q?: string;
  organizationId?: string;
  studentId?: string;
  page: number;
  limit: number;
}

interface ProjectRow {
  id: string;
  organization_id: string;
  organization_name: string;
  organization_type: string | null;
  organization_verified: boolean | null;
  organization_featured: boolean | null;
  assigned_student_id: string | null;
  assigned_student_name: string | null;
  title: string;
  description: string;
  technologies: string[];
  category: string;
  modality: string;
  difficulty: string;
  payment: number | null;
  status: ProjectStatus;
  start_date: string | null;
  end_date: string | null;
  started_at: Date | null;
  created_at: Date;
  updated_at: Date;
  milestone_count?: string;
  completed_count?: string;
  applications_count?: string;
}

const PROJECT_SELECT = `
  SELECT p.*, u.name AS organization_name,
         op.organization_type,
         (op.verification_status = 'Verificado') AS organization_verified,
         (op.subscription_level = 'Destacado') AS organization_featured,
         s.name AS assigned_student_name,
         (SELECT count(*)::text FROM milestones m WHERE m.project_id = p.id) AS milestone_count,
         (SELECT count(*)::text FROM milestones m WHERE m.project_id = p.id AND m.status = 'Completado') AS completed_count,
         (SELECT count(*)::text FROM applications a WHERE a.project_id = p.id) AS applications_count
    FROM projects p
    JOIN users u ON u.id = p.organization_id
    LEFT JOIN organization_profiles op ON op.user_id = p.organization_id
    LEFT JOIN users s ON s.id = p.assigned_student_id
`;

interface MilestoneRow {
  id: string;
  project_id: string;
  description: string;
  due_date: string;
  status: MilestoneStatus;
  evidence_url: string | null;
  completed_at: Date | null;
  completed_by: string | null;
  order_index: number;
  review_comment: string | null;
}

function mapMilestone(row: MilestoneRow): MilestoneRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    description: row.description,
    dueDate: row.due_date,
    status: row.status,
    evidenceUrl: row.evidence_url,
    completedAt: row.completed_at,
    completedBy: row.completed_by,
    orderIndex: row.order_index,
    reviewComment: row.review_comment
  };
}

function mapSummary(row: ProjectRow): ProjectSummary {
  return {
    id: row.id,
    organizationId: row.organization_id,
    organizationName: row.organization_name,
    organizationType: row.organization_type ?? "Otro",
    organizationFeatured: Boolean(row.organization_featured),
    assignedStudentId: row.assigned_student_id,
    assignedStudentName: row.assigned_student_name ?? null,
    title: row.title,
    description: row.description,
    technologies: row.technologies,
    category: row.category,
    modality: row.modality,
    difficulty: row.difficulty,
    payment: row.payment,
    status: row.status,
    startDate: row.start_date,
    endDate: row.end_date,
    startedAt: row.started_at,
    createdAt: row.created_at,
    milestoneCount: Number(row.milestone_count ?? 0),
    completedMilestones: Number(row.completed_count ?? 0),
    applicationsCount: Number(row.applications_count ?? 0)
  };
}

function mapProject(row: ProjectRow, milestones: MilestoneRecord[] = []): ProjectRecord {
  const summary = mapSummary(row);
  return {
    id: summary.id,
    organizationId: summary.organizationId,
    organizationName: summary.organizationName,
    organizationType: summary.organizationType,
    organizationVerified: Boolean(row.organization_verified),
    organizationFeatured: summary.organizationFeatured,
    assignedStudentId: summary.assignedStudentId,
    assignedStudentName: summary.assignedStudentName,
    title: summary.title,
    description: summary.description,
    technologies: summary.technologies,
    category: summary.category,
    modality: summary.modality,
    difficulty: summary.difficulty,
    payment: summary.payment,
    status: summary.status,
    startDate: summary.startDate,
    endDate: summary.endDate,
    startedAt: summary.startedAt,
    createdAt: summary.createdAt,
    updatedAt: row.updated_at,
    applicationsCount: summary.applicationsCount,
    milestones
  };
}

export interface CreateProjectInput {
  title: string;
  description: string;
  technologies: string[];
  category?: string;
  modality?: string;
  difficulty?: string;
  payment?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  milestones: Array<{ description: string; dueDate: string }>;
}

export interface MilestoneWithProject extends MilestoneRecord {
  organizationId: string;
  assignedStudentId: string | null;
  projectStatus: ProjectStatus;
  projectTitle: string;
}

export class ProjectRepository {
  constructor(private readonly pool: Pool) {}

  async create(organizationId: string, input: CreateProjectInput): Promise<ProjectRecord> {
    return withTransaction(this.pool, async (client) => {
      const projectResult = await client.query<{ id: string }>(
        `INSERT INTO projects
           (organization_id, title, description, technologies, category, modality,
            difficulty, payment, start_date, end_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id`,
        [
          organizationId,
          input.title.trim(),
          input.description.trim(),
          input.technologies,
          input.category ?? "Desarrollo Web",
          input.modality ?? "Remoto",
          input.difficulty ?? "Intermedio",
          input.payment ?? null,
          input.startDate ?? null,
          input.endDate ?? null
        ]
      );
      const projectId = projectResult.rows[0].id;
      await this.insertMilestones(client, projectId, input.milestones);
      return (await this.findById(projectId, client)) as ProjectRecord;
    });
  }

  async updateDraft(id: string, input: CreateProjectInput): Promise<ProjectRecord> {
    return withTransaction(this.pool, async (client) => {
      await client.query(
        `UPDATE projects
            SET title = $2, description = $3, technologies = $4, category = $5, modality = $6,
                difficulty = $7, payment = $8, start_date = $9, end_date = $10, updated_at = now()
          WHERE id = $1`,
        [
          id,
          input.title.trim(),
          input.description.trim(),
          input.technologies,
          input.category ?? "Desarrollo Web",
          input.modality ?? "Remoto",
          input.difficulty ?? "Intermedio",
          input.payment ?? null,
          input.startDate ?? null,
          input.endDate ?? null
        ]
      );
      await client.query("DELETE FROM milestones WHERE project_id = $1", [id]);
      await this.insertMilestones(client, id, input.milestones);
      return (await this.findById(id, client)) as ProjectRecord;
    });
  }

  private async insertMilestones(
    client: PoolClient,
    projectId: string,
    milestones: Array<{ description: string; dueDate: string }>
  ) {
    for (const [index, milestone] of milestones.entries()) {
      await client.query(
        `INSERT INTO milestones (project_id, description, due_date, order_index)
         VALUES ($1, $2, $3, $4)`,
        [projectId, milestone.description.trim(), milestone.dueDate, index]
      );
    }
  }

  async findById(id: string, client?: Pool | PoolClient): Promise<ProjectRecord | null> {
    const executor = client ?? this.pool;
    const result = await executor.query<ProjectRow>(`${PROJECT_SELECT} WHERE p.id = $1`, [id]);
    const row = result.rows[0];
    if (!row) return null;
    const milestones = await this.getMilestones(id, executor);
    return mapProject(row, milestones);
  }

  async getMilestones(
    projectId: string,
    client?: Pool | PoolClient
  ): Promise<MilestoneRecord[]> {
    const executor = client ?? this.pool;
    const result = await executor.query<MilestoneRow>(
      "SELECT * FROM milestones WHERE project_id = $1 ORDER BY order_index ASC",
      [projectId]
    );
    return result.rows.map(mapMilestone);
  }

  async list(filters: ProjectFilters): Promise<{ items: ProjectSummary[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    const add = (condition: (index: number) => string, value: unknown) => {
      params.push(value);
      conditions.push(condition(params.length));
    };

    if (filters.status) {
      add((i) => `p.status = $${i}`, filters.status);
    }
    if (filters.organizationId) {
      add((i) => `p.organization_id = $${i}`, filters.organizationId);
    }
    if (filters.studentId) {
      add(
        (i) =>
          `(p.assigned_student_id = $${i} OR EXISTS (
             SELECT 1 FROM applications a
              WHERE a.project_id = p.id AND a.student_id = $${i} AND a.status = 'Aceptada'
           ))`,
        filters.studentId
      );
    }
    if (filters.technology) {
      add(
        (i) =>
          `EXISTS (SELECT 1 FROM unnest(p.technologies) t WHERE lower(t) = lower($${i}))`,
        filters.technology
      );
    }
    if (filters.category) {
      add((i) => `p.category = $${i}`, filters.category);
    }
    if (filters.difficulty) {
      add((i) => `p.difficulty = $${i}`, filters.difficulty);
    }
    if (filters.modality) {
      add((i) => `p.modality = $${i}`, filters.modality);
    }
    if (filters.organizationType) {
      add(
        (i) => `EXISTS (SELECT 1 FROM organization_profiles o WHERE o.user_id = p.organization_id AND o.organization_type = $${i})`,
        filters.organizationType
      );
    }
    if (filters.q) {
      add(
        (i) => `(p.title ILIKE $${i} OR p.description ILIKE $${i}
                 OR EXISTS (SELECT 1 FROM unnest(p.technologies) t WHERE t ILIKE $${i})
                 OR EXISTS (SELECT 1 FROM users o WHERE o.id = p.organization_id AND o.name ILIKE $${i}))`,
        `%${filters.q}%`
      );
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const offset = (filters.page - 1) * filters.limit;

    const countResult = await this.pool.query<{ total: string }>(
      `SELECT count(*)::text AS total FROM projects p ${where}`,
      params
    );

    params.push(filters.limit, offset);
    const result = await this.pool.query<ProjectRow>(
      `${PROJECT_SELECT}
         ${where}
        ORDER BY (op.subscription_level = 'Destacado') DESC, p.created_at DESC
        LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return {
      items: result.rows.map(mapSummary),
      total: Number(countResult.rows[0]?.total ?? 0)
    };
  }

  async updateStatus(
    id: string,
    status: ProjectStatus,
    client?: Pool | PoolClient
  ): Promise<ProjectRecord | null> {
    const executor = client ?? this.pool;
    const result = await executor.query<ProjectRow>(
      `UPDATE projects
          SET status = $2, updated_at = now()
        WHERE id = $1
        RETURNING *, ''::text AS organization_name`,
      [id, status]
    );
    return result.rows[0] ? this.findById(id, executor) : null;
  }

  async publish(id: string, organizationId: string): Promise<ProjectRecord | null> {
    const result = await this.pool.query<ProjectRow>(
      `UPDATE projects
          SET status = 'Publicado', updated_at = now()
        WHERE id = $1 AND organization_id = $2 AND status = 'Borrador'
        RETURNING *, ''::text AS organization_name`,
      [id, organizationId]
    );
    return result.rows[0] ? this.findById(id) : null;
  }

  async assignStudent(id: string, studentId: string): Promise<ProjectRecord | null> {
    const result = await this.pool.query<ProjectRow>(
      `UPDATE projects
          SET assigned_student_id = $2, status = 'En Proceso', started_at = now(), updated_at = now()
        WHERE id = $1 AND status = 'Publicado'
        RETURNING *, ''::text AS organization_name`,
      [id, studentId]
    );
    return result.rows[0] ? this.findById(id) : null;
  }

  async allMilestonesCompleted(projectId: string): Promise<boolean> {
    const result = await this.pool.query<{ total: string; completed: string }>(
      `SELECT count(*)::text AS total,
              count(*) FILTER (WHERE status = 'Completado')::text AS completed
         FROM milestones
        WHERE project_id = $1`,
      [projectId]
    );
    const total = Number(result.rows[0]?.total ?? 0);
    const completed = Number(result.rows[0]?.completed ?? 0);
    return total > 0 && total === completed;
  }

  async lastEvidenceUrl(projectId: string): Promise<string | null> {
    const result = await this.pool.query<{ evidence_url: string | null }>(
      `SELECT evidence_url
         FROM milestones
        WHERE project_id = $1 AND evidence_url IS NOT NULL
        ORDER BY completed_at DESC NULLS LAST
        LIMIT 1`,
      [projectId]
    );
    return result.rows[0]?.evidence_url ?? null;
  }

  async findMilestoneById(milestoneId: string): Promise<MilestoneWithProject | null> {
    const result = await this.pool.query<
      MilestoneRow & {
        organization_id: string;
        assigned_student_id: string | null;
        project_status: ProjectStatus;
        project_title: string;
      }
    >(
      `SELECT m.*, p.organization_id, p.assigned_student_id,
              p.status AS project_status, p.title AS project_title
         FROM milestones m
         JOIN projects p ON p.id = m.project_id
        WHERE m.id = $1`,
      [milestoneId]
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      ...mapMilestone(row),
      organizationId: row.organization_id,
      assignedStudentId: row.assigned_student_id,
      projectStatus: row.project_status,
      projectTitle: row.project_title
    };
  }

  async updateMilestone(
    milestoneId: string,
    input: {
      status: MilestoneStatus;
      evidenceUrl?: string | null;
      completedAt?: Date | null;
      completedBy?: string | null;
      reviewComment?: string | null;
    }
  ): Promise<MilestoneRecord | null> {
    const result = await this.pool.query<MilestoneRow>(
      `UPDATE milestones
          SET status = $2,
              evidence_url = $3,
              completed_at = $4,
              completed_by = $5,
              review_comment = $6
        WHERE id = $1
        RETURNING *`,
      [
        milestoneId,
        input.status,
        input.evidenceUrl ?? null,
        input.completedAt ?? null,
        input.completedBy ?? null,
        input.reviewComment ?? null
      ]
    );
    return result.rows[0] ? mapMilestone(result.rows[0]) : null;
  }

  async countByStatus(): Promise<Record<string, number>> {
    const result = await this.pool.query<{ status: ProjectStatus; total: string }>(
      "SELECT status, count(*)::text AS total FROM projects GROUP BY status"
    );
    return Object.fromEntries(result.rows.map((row) => [row.status, Number(row.total)]));
  }
}
