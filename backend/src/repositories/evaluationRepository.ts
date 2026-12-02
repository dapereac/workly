import type { Pool, PoolClient } from "pg";

export interface EvaluationRecord {
  id: string;
  projectId: string;
  studentId: string;
  score: number;
  comment: string;
  evaluatorType: string;
  role: string;
  repositoryUrl: string;
  deploymentUrl: string | null;
  experienceMonths: number;
  createdAt: Date;
}

interface EvaluationRow {
  id: string;
  project_id: string;
  student_id: string;
  score: number;
  comment: string;
  evaluator_type: string;
  role: string;
  repository_url: string;
  deployment_url: string | null;
  experience_months: number;
  created_at: Date;
}

function mapEvaluation(row: EvaluationRow): EvaluationRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    studentId: row.student_id,
    score: row.score,
    comment: row.comment,
    evaluatorType: row.evaluator_type,
    role: row.role,
    repositoryUrl: row.repository_url,
    deploymentUrl: row.deployment_url,
    experienceMonths: row.experience_months,
    createdAt: row.created_at
  };
}

export class EvaluationRepository {
  constructor(private readonly pool: Pool) {}

  async create(
    input: {
      projectId: string;
      studentId: string;
      score: number;
      comment: string;
      role: string;
      repositoryUrl: string;
      deploymentUrl: string | null;
      experienceMonths: number;
    },
    client?: PoolClient
  ): Promise<EvaluationRecord> {
    const executor = client ?? this.pool;
    const result = await executor.query<EvaluationRow>(
      `INSERT INTO evaluations
         (project_id, student_id, score, comment, role, repository_url, deployment_url, experience_months)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        input.projectId,
        input.studentId,
        input.score,
        input.comment.trim(),
        input.role.trim(),
        input.repositoryUrl.trim(),
        input.deploymentUrl,
        input.experienceMonths
      ]
    );
    return mapEvaluation(result.rows[0]);
  }

  async findByProject(projectId: string): Promise<EvaluationRecord | null> {
    const result = await this.pool.query<EvaluationRow>(
      "SELECT * FROM evaluations WHERE project_id = $1",
      [projectId]
    );
    return result.rows[0] ? mapEvaluation(result.rows[0]) : null;
  }

  async countAll(): Promise<number> {
    const result = await this.pool.query<{ total: string }>(
      "SELECT count(*)::text AS total FROM evaluations"
    );
    return Number(result.rows[0]?.total ?? 0);
  }
}
