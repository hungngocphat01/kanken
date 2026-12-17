import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { Pool } from "pg";
import {
  usernameSchema,
  newPasswordSchema,
  hashPassword,
} from "../src/lib/server/credentials.ts";

async function readPassword() {
  if (!process.stdin.isTTY)
    return (await Array.fromAsync(process.stdin))
      .join("")
      .replace(/\r?\n$/, "");

  // Readline handles terminal editing while its output sink suppresses echo.
  const input = createInterface({
    input: process.stdin,
    output: new Writable({
      write(_chunk, _encoding, done) {
        done();
      },
    }),
    terminal: true,
  });
  const cancel = new AbortController();
  input.once("SIGINT", () => cancel.abort());
  process.stderr.write("Initial password: ");
  try {
    return await input.question("", { signal: cancel.signal });
  } finally {
    input.close();
    process.stderr.write("\n");
  }
}

async function main() {
  const database = process.env.DATABASE_URL;
  if (!database)
    throw Error("DATABASE_URL is missing from the server environment");
  const username = usernameSchema.safeParse(process.argv[2]);
  if (!username.success)
    throw Error(
      "Usage: node scripts/account.ts USERNAME (2–48 letters, digits, dots, underscores or hyphens)",
    );
  const secret = newPasswordSchema.safeParse(await readPassword());
  if (!secret.success) throw Error("Password must have 12–256 characters");

  const pool = new Pool({ connectionString: database });
  try {
    await pool.query(
      "INSERT INTO kanken.accounts(username,password_hash) VALUES ($1,$2)",
      [username.data, await hashPassword(secret.data)],
    );
    console.log(`Created account ${username.data}`);
  } catch (error) {
    const code =
      typeof error === "object" && error && "code" in error ? error.code : null;
    if (code === "23505") throw Error("Username already exists");
    if (code === "42P01")
      throw Error("Account table is missing. Run the Kanken migration first.");
    throw Error(
      "Account could not be created. Check PostgreSQL connectivity and permissions.",
    );
  } finally {
    await pool.end();
  }
}

try {
  await main();
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Account could not be created",
  );
  process.exitCode = 1;
}
