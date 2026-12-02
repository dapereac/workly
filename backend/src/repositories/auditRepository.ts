import type { Pool, PoolClient } from "pg";

export interface AuditEntry {
  id: string;
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  ip: string | null;
  createdAt: Date;
  actorName: string | null;
}

interface AuditRow {
  id: string;
  actor_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  ip: string | null;
  created_at: Date;
  actor_name?: string | null;
}

function mapAudit(row: AuditRow): AuditEntry {
  return {
    id: String(row.id),
    actorId: row.actor_id,
    action: row.action,
    entity: row.entity,
    entityId: row.entity_id,
    metadata: row.metadata,
    ip: row.ip,
    createdAt: row.created_at,
    actorName: row.actor_name ?? null
  };
}

export class AuditRepository {
  constructor(private readonly pool: Pool) {}

  async record(
    input: {
      actorId?: string | null;
      action: string;
      entity: string;
      entityId?: string | null;
      metadata?: Record<string, unknown>;
      ip?: string | null;
    },
    client?: PoolClient
  ): Promise<void> {
    const executor = client ?? this.pool;
    await executor.query(
      `INSERT INTO audit_log (actor_id, action, entity, entity_id, metadata, ip)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
      [
        input.actorId ?? null,
        input.action,
        input.entity,
        input.entityId ?? null,
        JSON.stringify(input.metadata ?? {}),
        input.ip ?? null
      ]
    );
  }

  async list(filters: {
    action?: string;
    entity?: string;
    actorId?: string;
    page: number;
    limit: number;
  }): Promise<{ items: AuditEntry[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    const add = (condition: (index: number) => string, value: unknown) => {
      params.push(value);
      conditions.push(condition(params.length));
    };

    if (filters.action) add((i) => `a.action = $${i}`, filters.action);
    if (filters.entity) add((i) => `a.entity = $${i}`, filters.entity);
    if (filters.actorId) add((i) => `a.actor_id = $${i}`, filters.actorId);

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const countResult = await this.pool.query<{ total: string }>(
      `SELECT count(*)::text AS total FROM audit_log a ${where}`,
      params
    );

    params.push(filters.limit, (filters.page - 1) * filters.limit);
    const result = await this.pool.query<AuditRow>(
      `SELECT a.*, u.name AS actor_name
         FROM audit_log a
         LEFT JOIN users u ON u.id = a.actor_id
        ${where}
        ORDER BY a.created_at DESC, a.id DESC
        LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    return {
      items: result.rows.map(mapAudit),
      total: Number(countResult.rows[0]?.total ?? 0)
    };
  }

  async countAll(): Promise<number> {
    const result = await this.pool.query<{ total: string }>(
      "SELECT count(*)::text AS total FROM audit_log"
    );
    return Number(result.rows[0]?.total ?? 0);
  }
}
