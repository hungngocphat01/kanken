import { env } from "$env/dynamic/private";
import { Pool } from "pg";
let pool: Pool | undefined;
export function db() {
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  if (!pool) {
    pool = new Pool({
      connectionString: env.DATABASE_URL,
      max: 8,
      connectionTimeoutMillis: 5000,
    });
    pool.on("error", (error) =>
      console.error("PostgreSQL idle connection error", error.name),
    );
  }
  return pool;
}
