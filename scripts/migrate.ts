import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { Pool } from "pg";
const url = process.env.DATABASE_URL;
if (!url) throw Error("DATABASE_URL is required");
const directory = new URL("../db/", import.meta.url);
const files = (await readdir(directory))
  .filter((file) => /^\d{3}\.sql$/.test(file))
  .sort();
const pool = new Pool({ connectionString: url });
const client = await pool.connect();
try {
  await client.query("SELECT pg_advisory_lock(725114, 1)");
  await client.query("CREATE SCHEMA IF NOT EXISTS kanken");
  await client.query(`CREATE TABLE IF NOT EXISTS kanken.migrations (
    name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
  )`);
  for (const file of files) {
    const sql = await readFile(new URL(file, directory), "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    const { rows } = await client.query<{ checksum: string }>(
      "SELECT checksum FROM kanken.migrations WHERE name = $1",
      [file],
    );
    if (rows.length) {
      if (rows[0].checksum !== checksum)
        throw Error(`Applied migration changed: ${file}`);
      continue;
    }
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query(
        "INSERT INTO kanken.migrations(name, checksum) VALUES ($1, $2)",
        [file, checksum],
      );
      await client.query("COMMIT");
      console.log(`Applied ${file}`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
  console.log("Schema is up to date");
} finally {
  client.release(true);
  await pool.end();
}
