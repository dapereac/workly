import { Pool, PoolClient } from "pg";
import pg from "pg";

pg.types.setTypeParser(1082, (value: string) => value);

export function createPool(connectionString: string): Pool {
  const esSupabase = connectionString.includes("supabase");
  return new Pool({
    connectionString: esSupabase ? connectionString.replace(/[?&]sslmode=[^&]*/, "") : connectionString,
    ssl: esSupabase ? { rejectUnauthorized: false } : undefined,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000
  });
}

export async function withTransaction<T>(
  pool: Pool,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export type { Pool, PoolClient };
