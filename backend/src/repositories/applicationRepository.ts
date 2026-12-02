import type { Pool } from "pg";
import type { ApplicationStatus, ProjectStatus } from "../types";

export interface ApplicationRecord {
  id: string;
  projectId: string;
  projectTitle: string;
  organizationId: string;
  projectStatus: ProjectStatus;
  studentId: string;
  studentName: string;
  studentUniversity: string;
  studentSkills: string[];
  studentCareer: string;
  studentSemester: number;
  studentGithubUrl: string | null;
  studentAvailability: number;
  organizationName: string;
  message: string;
  status: ApplicationStatus;
  matchingScore: number;
  createdAt: Date;
}

interface ApplicationRow {
  id: string;
  project_id: string;
  project_title: string;
  organization_id: string;
  project_status: ProjectStatus;
  student_id: string;
  student_name: string;
  student_university: string;
  student_skills: string[];
  student_career: string;
  student_semester: number;
  student_github_url: string | null;
  student_availability: number;
  organization_name: string;
  message: string;
  status: ApplicationStatus;
  matching_score: string;
  created_at: Date;
}

function mapApplication(row: ApplicationRow): ApplicationRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    projectTitle: row.project_title,
    organizationId: row.organization_id,
    projectStatus: row.project_status,
    studentId: row.student_id,
    studentName: row.student_name,
    studentUniversity: row.student_university,
    studentSkills: row.student_skills,
    studentCareer: row.student_career,
    studentSemester: row.student_semester,
    studentGithubUrl: row.student_github_url,
    studentAvailability: row.student_availability,
    organizationName: row.organization_name,
    message: row.message,
    status: row.status,
    matchingScore: Number(row.matching_score),
    createdAt: row.created_at
  };
}

const BASE_SELECT = `
  SELECT a.*,
         p.title AS project_title,
         p.organization_id,
         p.status AS project_status,
         u.name AS student_name,
         sp.university AS student_university,
         sp.skills AS student_skills,
         sp.career AS student_career,
         sp.semester AS student_semester,
         sp.github_url AS student_github_url,
         sp.availability_hours AS student_availability,
         o.name AS organization_name
    FROM applications a
    JOIN projects p ON p.id = a.project_id
    JOIN users o ON o.id = p.organization_id
    JOIN users u ON u.id = a.student_id
    JOIN student_profiles sp ON sp.user_id = a.student_id
`;

export class ApplicationRepository {
  constructor(private readonly pool: Pool) {}

  async create(input: {
    projectId: string;
    studentId: string;
    message: string;
    matchingScore: number;
  }): Promise<ApplicationRecord> {
    const result = await this.pool.query<{ id: string }>(
      `INSERT INTO applications (project_id, student_id, message, matching_score)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [input.projectId, input.studentId, input.message.trim(), input.matchingScore]
    );
    return (await this.findById(result.rows[0].id)) as ApplicationRecord;
  }

  async findById(id: string): Promise<ApplicationRecord | null> {
    const result = await this.pool.query<ApplicationRow>(`${BASE_SELECT} WHERE a.id = $1`, [id]);
    return result.rows[0] ? mapApplication(result.rows[0]) : null;
  }

  async findByProjectAndStudent(
    projectId: string,
    studentId: string
  ): Promise<ApplicationRecord | null> {
    const result = await this.pool.query<ApplicationRow>(
      `${BASE_SELECT} WHERE a.project_id = $1 AND a.student_id = $2`,
      [projectId, studentId]
    );
    return result.rows[0] ? mapApplication(result.rows[0]) : null;
  }

  async listByProject(
    projectId: string,
    page: number,
    limit: number
  ): Promise<{ items: ApplicationRecord[]; total: number }> {
    const countResult = await this.pool.query<{ total: string }>(
      "SELECT count(*)::text AS total FROM applications WHERE project_id = $1",
      [projectId]
    );
    const result = await this.pool.query<ApplicationRow>(
      `${BASE_SELECT}
        WHERE a.project_id = $1
        ORDER BY a.matching_score DESC, a.created_at ASC
        LIMIT $2 OFFSET $3`,
      [projectId, limit, (page - 1) * limit]
    );
    return {
      items: result.rows.map(mapApplication),
      total: Number(countResult.rows[0]?.total ?? 0)
    };
  }

  async listByStudent(
    studentId: string,
    page: number,
    limit: number
  ): Promise<{ items: ApplicationRecord[]; total: number }> {
    const countResult = await this.pool.query<{ total: string }>(
      "SELECT count(*)::text AS total FROM applications WHERE student_id = $1",
      [studentId]
    );
    const result = await this.pool.query<ApplicationRow>(
      `${BASE_SELECT}
        WHERE a.student_id = $1
        ORDER BY a.created_at DESC
        LIMIT $2 OFFSET $3`,
      [studentId, limit, (page - 1) * limit]
    );
    return {
      items: result.rows.map(mapApplication),
      total: Number(countResult.rows[0]?.total ?? 0)
    };
  }

  async updateStatus(id: string, status: ApplicationStatus): Promise<ApplicationRecord | null> {
    await this.pool.query("UPDATE applications SET status = $2 WHERE id = $1", [id, status]);
    return this.findById(id);
  }

  async rejectOtherPending(projectId: string, exceptId: string): Promise<number> {
    const result = await this.pool.query(
      `UPDATE applications
          SET status = 'Rechazada'
        WHERE project_id = $1 AND id <> $2 AND status = 'Pendiente'`,
      [projectId, exceptId]
    );
    return result.rowCount ?? 0;
  }

  async listByOrganization(organizationId: string): Promise<ApplicationRecord[]> {
    const result = await this.pool.query<ApplicationRow>(
      `${BASE_SELECT} WHERE p.organization_id = $1 ORDER BY a.created_at DESC`,
      [organizationId]
    );
    return result.rows.map(mapApplication);
  }

  async countAll(): Promise<number> {
    const result = await this.pool.query<{ total: string }>(
      "SELECT count(*)::text AS total FROM applications"
    );
    return Number(result.rows[0]?.total ?? 0);
  }
}
