import fs from "node:fs/promises";
import path from "node:path";
import type { Pool } from "pg";

export async function runMigrations(
  pool: Pool,
  migrationsDir = path.join(process.cwd(), "db", "migrations")
): Promise<string[]> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const files = (await fs.readdir(migrationsDir))
    .filter((file) => file.endsWith(".sql"))
    .sort();

  const applied: string[] = [];
  for (const file of files) {
    const existing = await pool.query("SELECT 1 FROM schema_migrations WHERE name = $1", [file]);
    if ((existing.rowCount ?? 0) > 0) {
      continue;
    }

    const sql = await fs.readFile(path.join(migrationsDir, file), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
      await client.query("COMMIT");
      applied.push(file);
    } catch (error) {
      await client.query("ROLLBACK");
      throw new Error(`Falló la migración ${file}: ${(error as Error).message}`);
    } finally {
      client.release();
    }
  }

  return applied;
}
