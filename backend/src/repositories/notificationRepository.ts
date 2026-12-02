import type { Pool, PoolClient } from "pg";

export interface NotificationRecord {
  id: string;
  userId: string;
  type: string;
  payload: Record<string, unknown>;
  status: string;
  createdAt: Date;
  sentAt: Date | null;
  readAt: Date | null;
}

// Patrón GoF Observer (comportamiento): los observadores se suscriben y reciben cada notificación nueva
export interface NotificationObserver {
  notificar(notification: NotificationRecord): Promise<void>;
}

interface NotificationRow {
  id: string;
  user_id: string;
  type: string;
  payload: Record<string, unknown>;
  status: string;
  created_at: Date;
  sent_at: Date | null;
  read_at: Date | null;
}

function mapNotification(row: NotificationRow): NotificationRecord {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    payload: row.payload,
    status: row.status,
    createdAt: row.created_at,
    sentAt: row.sent_at,
    readAt: row.read_at
  };
}

export class NotificationRepository {
  private observers: NotificationObserver[] = [];

  constructor(private readonly pool: Pool) {}

  subscribe(observer: NotificationObserver) {
    this.observers.push(observer);
  }

  async create(
    input: {
      userId: string;
      type: string;
      payload?: Record<string, unknown>;
    },
    client?: PoolClient
  ): Promise<NotificationRecord> {
    const executor = client ?? this.pool;
    const result = await executor.query<NotificationRow>(
      `INSERT INTO notifications (user_id, type, payload)
       VALUES ($1, $2, $3::jsonb)
       RETURNING *`,
      [input.userId, input.type, JSON.stringify(input.payload ?? {})]
    );
    const notification = mapNotification(result.rows[0]);
    for (const observer of this.observers) {
      observer.notificar(notification).catch(() => undefined);
    }
    return notification;
  }

  async countUnread(userId: string): Promise<number> {
    const result = await this.pool.query<{ total: string }>(
      "SELECT count(*)::text AS total FROM notifications WHERE user_id = $1 AND read_at IS NULL",
      [userId]
    );
    return Number(result.rows[0]?.total ?? 0);
  }

  async markAllRead(userId: string): Promise<void> {
    await this.pool.query(
      "UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL",
      [userId]
    );
  }

  async updateStatus(id: string, status: "Enviado" | "Fallido"): Promise<void> {
    await this.pool.query(
      `UPDATE notifications
          SET status = $2, sent_at = CASE WHEN $2 = 'Enviado' THEN now() ELSE sent_at END
        WHERE id = $1`,
      [id, status]
    );
  }

  async listByUser(
    userId: string,
    page: number,
    limit: number
  ): Promise<{ items: NotificationRecord[]; total: number }> {
    const countResult = await this.pool.query<{ total: string }>(
      "SELECT count(*)::text AS total FROM notifications WHERE user_id = $1",
      [userId]
    );
    const result = await this.pool.query<NotificationRow>(
      `SELECT * FROM notifications
        WHERE user_id = $1
        ORDER BY created_at DESC
        LIMIT $2 OFFSET $3`,
      [userId, limit, (page - 1) * limit]
    );
    return {
      items: result.rows.map(mapNotification),
      total: Number(countResult.rows[0]?.total ?? 0)
    };
  }

  async countPending(): Promise<number> {
    const result = await this.pool.query<{ total: string }>(
      "SELECT count(*)::text AS total FROM notifications WHERE status = 'Pendiente'"
    );
    return Number(result.rows[0]?.total ?? 0);
  }
}
