import type { Pool, PoolClient } from "pg";
import type { CertificateStatus } from "../types";
import type { CertificatePayload } from "../domain/certificate";

export interface CertificateRecord {
  id: string;
  projectId: string;
  projectTitle: string;
  studentId: string;
  studentName: string;
  studentUniversity: string;
  studentSkills: string[];
  role: string;
  repositoryUrl: string;
  deploymentUrl: string | null;
  experienceMonths: number;
  qrCode: string;
  payload: CertificatePayload;
  hash: string;
  signature: string;
  status: CertificateStatus;
  issuedAt: Date;
  revokedAt: Date | null;
  revocationReason: string | null;
  evaluationScore: number | null;
  evaluationComment: string | null;
  organizationId: string;
  organizationName: string;
  technologies: string[];
}

interface CertificateRow {
  id: string;
  project_id: string;
  project_title: string;
  student_id: string;
  student_name: string;
  student_university: string;
  student_skills: string[];
  role: string;
  repository_url: string;
  deployment_url: string | null;
  experience_months: number;
  qr_code: string;
  payload: CertificatePayload;
  hash: string;
  signature: string;
  status: CertificateStatus;
  issued_at: Date;
  revoked_at: Date | null;
  revocation_reason: string | null;
  evaluation_score: number | null;
  evaluation_comment: string | null;
  organization_id: string;
  organization_name: string;
  technologies: string[];
}

function mapCertificate(row: CertificateRow): CertificateRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    projectTitle: row.project_title,
    studentId: row.student_id,
    studentName: row.student_name,
    studentUniversity: row.student_university,
    studentSkills: row.student_skills,
    role: row.role,
    repositoryUrl: row.repository_url,
    deploymentUrl: row.deployment_url,
    experienceMonths: row.experience_months,
    qrCode: row.qr_code,
    payload: row.payload,
    hash: row.hash,
    signature: row.signature,
    status: row.status,
    issuedAt: row.issued_at,
    revokedAt: row.revoked_at,
    revocationReason: row.revocation_reason,
    evaluationScore: row.evaluation_score,
    evaluationComment: row.evaluation_comment,
    organizationId: row.organization_id,
    organizationName: row.organization_name,
    technologies: row.technologies
  };
}

const BASE_SELECT = `
  SELECT c.*,
         p.title AS project_title,
         u.name AS student_name,
         sp.university AS student_university,
         sp.skills AS student_skills,
         e.score AS evaluation_score,
         e.comment AS evaluation_comment,
         p.organization_id,
         o.name AS organization_name,
         p.technologies
    FROM certificates c
    JOIN projects p ON p.id = c.project_id
    JOIN users o ON o.id = p.organization_id
    JOIN users u ON u.id = c.student_id
    JOIN student_profiles sp ON sp.user_id = c.student_id
    LEFT JOIN evaluations e ON e.project_id = c.project_id
`;

export interface TalentFilters {
  includeRevoked?: boolean;
  skill?: string;
  technology?: string;
  q?: string;
  page: number;
  limit: number;
}

export class CertificateRepository {
  constructor(private readonly pool: Pool) {}

  async create(
    input: {
      projectId: string;
      studentId: string;
      role: string;
      repositoryUrl: string;
      deploymentUrl: string | null;
      experienceMonths: number;
      qrCode: string;
      payload: CertificatePayload;
      hash: string;
      signature: string;
    },
    client?: PoolClient
  ): Promise<CertificateRecord> {
    const executor = client ?? this.pool;
    const result = await executor.query<{ id: string }>(
      `INSERT INTO certificates
         (project_id, student_id, role, repository_url, deployment_url, experience_months,
          qr_code, payload, hash, signature)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)
       RETURNING id`,
      [
        input.projectId,
        input.studentId,
        input.role,
        input.repositoryUrl,
        input.deploymentUrl,
        input.experienceMonths,
        input.qrCode,
        JSON.stringify(input.payload),
        input.hash,
        input.signature
      ]
    );
    return (await this.findById(result.rows[0].id, executor)) as CertificateRecord;
  }

  async findById(
    id: string,
    client?: Pool | PoolClient
  ): Promise<CertificateRecord | null> {
    const executor = client ?? this.pool;
    const result = await executor.query<CertificateRow>(`${BASE_SELECT} WHERE c.id = $1`, [id]);
    return result.rows[0] ? mapCertificate(result.rows[0]) : null;
  }

  async findByProject(
    projectId: string,
    client?: Pool | PoolClient
  ): Promise<CertificateRecord | null> {
    const executor = client ?? this.pool;
    const result = await executor.query<CertificateRow>(
      `${BASE_SELECT} WHERE c.project_id = $1`,
      [projectId]
    );
    return result.rows[0] ? mapCertificate(result.rows[0]) : null;
  }

  async listByStudent(studentId: string): Promise<CertificateRecord[]> {
    const result = await this.pool.query<CertificateRow>(
      `${BASE_SELECT} WHERE c.student_id = $1 ORDER BY c.issued_at DESC`,
      [studentId]
    );
    return result.rows.map(mapCertificate);
  }

  async findByQrCode(qrCode: string): Promise<CertificateRecord | null> {
    const result = await this.pool.query<CertificateRow>(
      `${BASE_SELECT} WHERE c.qr_code = $1`,
      [qrCode]
    );
    return result.rows[0] ? mapCertificate(result.rows[0]) : null;
  }

  async revoke(id: string, reason: string): Promise<CertificateRecord | null> {
    const result = await this.pool.query(
      `UPDATE certificates
          SET status = 'Revocado', revoked_at = now(), revocation_reason = $2
        WHERE id = $1 AND status = 'Vigente'
        RETURNING id`,
      [id, reason]
    );
    return result.rows[0] ? this.findById(id) : null;
  }

  async listTalent(filters: TalentFilters): Promise<{ items: CertificateRecord[]; total: number }> {
    const conditions: string[] = filters.includeRevoked ? ["TRUE"] : ["c.status = 'Vigente'"];
    const params: unknown[] = [];

    const add = (condition: (index: number) => string, value: unknown) => {
      params.push(value);
      conditions.push(condition(params.length));
    };

    if (filters.skill) {
      add(
        (i) =>
          `EXISTS (SELECT 1 FROM unnest(sp.skills) s WHERE lower(s) = lower($${i}))`,
        filters.skill
      );
    }
    if (filters.technology) {
      add(
        (i) =>
          `EXISTS (SELECT 1 FROM unnest(p.technologies) t WHERE lower(t) = lower($${i}))`,
        filters.technology
      );
    }
    if (filters.q) {
      add(
        (i) => `(u.name ILIKE $${i} OR p.title ILIKE $${i} OR c.role ILIKE $${i} OR c.qr_code ILIKE $${i})`,
        `%${filters.q}%`
      );
    }

    const where = `WHERE ${conditions.join(" AND ")}`;
    const countResult = await this.pool.query<{ total: string }>(
      `SELECT count(*)::text AS total
         FROM certificates c
         JOIN projects p ON p.id = c.project_id
         JOIN users u ON u.id = c.student_id
         JOIN student_profiles sp ON sp.user_id = c.student_id
         ${where}`,
      params
    );

    params.push(filters.limit, (filters.page - 1) * filters.limit);
    const result = await this.pool.query<CertificateRow>(
      `${BASE_SELECT}
        ${where}
        ORDER BY c.issued_at DESC
        LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return {
      items: result.rows.map(mapCertificate),
      total: Number(countResult.rows[0]?.total ?? 0)
    };
  }

  async countByStatus(): Promise<Record<string, number>> {
    const result = await this.pool.query<{ status: CertificateStatus; total: string }>(
      "SELECT status, count(*)::text AS total FROM certificates GROUP BY status"
    );
    return Object.fromEntries(result.rows.map((row) => [row.status, Number(row.total)]));
  }

  async countAll(): Promise<number> {
    const result = await this.pool.query<{ total: string }>(
      "SELECT count(*)::text AS total FROM certificates"
    );
    return Number(result.rows[0]?.total ?? 0);
  }
}
