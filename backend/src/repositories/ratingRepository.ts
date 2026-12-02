import type { Pool } from "pg";

export interface RatingRecord {
  id: string;
  projectId: string;
  projectTitle: string;
  studentId: string;
  studentName: string;
  organizationId: string;
  score: number;
  comment: string;
  createdAt: Date;
}

interface RatingRow {
  id: string;
  project_id: string;
  project_title: string;
  student_id: string;
  student_name: string;
  organization_id: string;
  score: number;
  comment: string;
  created_at: Date;
}

function mapRating(row: RatingRow): RatingRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    projectTitle: row.project_title,
    studentId: row.student_id,
    studentName: row.student_name,
    organizationId: row.organization_id,
    score: row.score,
    comment: row.comment,
    createdAt: row.created_at
  };
}

const BASE_SELECT = `
  SELECT r.*, p.title AS project_title, u.name AS student_name
    FROM experience_ratings r
    JOIN projects p ON p.id = r.project_id
    JOIN users u ON u.id = r.student_id
`;

export class RatingRepository {
  constructor(private readonly pool: Pool) {}

  async create(input: {
    projectId: string;
    studentId: string;
    organizationId: string;
    score: number;
    comment: string;
  }): Promise<RatingRecord> {
    const result = await this.pool.query<{ id: string }>(
      `INSERT INTO experience_ratings (project_id, student_id, organization_id, score, comment)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [input.projectId, input.studentId, input.organizationId, input.score, input.comment.trim()]
    );
    const rows = await this.pool.query<RatingRow>(`${BASE_SELECT} WHERE r.id = $1`, [result.rows[0].id]);
    return mapRating(rows.rows[0]);
  }

  async findByProject(projectId: string): Promise<RatingRecord | null> {
    const result = await this.pool.query<RatingRow>(`${BASE_SELECT} WHERE r.project_id = $1`, [projectId]);
    return result.rows[0] ? mapRating(result.rows[0]) : null;
  }

  async listByOrganization(organizationId: string): Promise<RatingRecord[]> {
    const result = await this.pool.query<RatingRow>(
      `${BASE_SELECT} WHERE r.organization_id = $1 ORDER BY r.created_at DESC`,
      [organizationId]
    );
    return result.rows.map(mapRating);
  }
}
