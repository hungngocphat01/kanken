import { Pool } from "pg";
import { progressSchema } from "../src/lib/progress-schema.ts";
import { usernameSchema } from "../src/lib/server/credentials.ts";

const database = process.env.DATABASE_URL;
if (!database) throw Error("DATABASE_URL is required");
const username = usernameSchema.parse(process.argv[2]);
const raw = (await Array.fromAsync(process.stdin)).join("");
const progress = progressSchema.parse(JSON.parse(raw));
const pool = new Pool({ connectionString: database });
try {
  const { rowCount } = await pool.query(
    `
    INSERT INTO kanken.progress(account_id,revision,updated_at,document)
    SELECT id, 1, now(), $2 FROM kanken.accounts WHERE username = $1
    ON CONFLICT (account_id) DO UPDATE SET
      revision = kanken.progress.revision + 1,
      updated_at = now(),
      document = excluded.document
    WHERE kanken.progress.document IS NULL`,
    [username, JSON.stringify(progress)],
  );
  if (!rowCount) throw Error("Account does not exist or already has progress");
  console.log(`Imported progress for ${username}`);
} finally {
  await pool.end();
}
