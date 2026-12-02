import "dotenv/config";
import { loadConfig } from "../config";
import { createPool } from "./pool";

async function main() {
  const config = loadConfig();
  const pool = createPool(config.DATABASE_URL);
  await pool.query(`
    DROP TABLE IF EXISTS experience_ratings, audit_log, notifications, refresh_tokens,
      certificates, evaluations, applications, milestones, projects, recruiter_profiles,
      organization_profiles, student_profiles, users, schema_migrations CASCADE
  `);
  console.log("Tablas borradas.");
  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
