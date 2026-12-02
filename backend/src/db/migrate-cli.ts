import "dotenv/config";
import { loadConfig } from "../config";
import { createPool } from "./pool";
import { runMigrations } from "./migrate";

async function main() {
  const config = loadConfig();
  const pool = createPool(config.DATABASE_URL);
  try {
    const applied = await runMigrations(pool);
    if (applied.length === 0) {
      console.log("No hay migraciones pendientes.");
    } else {
      console.log(`Migraciones aplicadas: ${applied.join(", ")}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
