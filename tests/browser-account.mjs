import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { Pool } from "pg";

export const origin = process.env.KANKEN_TEST_ORIGIN ?? "http://127.0.0.1:5188";

export async function fixture(progress) {
  const connectionString = process.env.KANKEN_TEST_DATABASE_URL;
  if (!connectionString)
    throw new Error(
      "Set KANKEN_TEST_DATABASE_URL to an isolated test database",
    );
  const pool = new Pool({ connectionString });
  const username = "test-" + randomUUID();
  const password = randomUUID();
  try {
    const {
      rows: [account],
    } = await pool.query(
      "INSERT INTO kanken.accounts(username,password_hash) VALUES ($1,$2) RETURNING id",
      [username, await hash(password)],
    );
    if (progress)
      await pool.query(
        "INSERT INTO kanken.progress(account_id,revision,updated_at,document) VALUES ($1,1,now(),$2)",
        [account.id, JSON.stringify(progress)],
      );
    return { ...account, username, password };
  } finally {
    await pool.end();
  }
}

export async function login(page, account = null) {
  account ??= await fixture();
  const response = await page.request.post(origin + "/login", {
    headers: { origin, accept: "text/html" },
    form: { username: account.username, password: account.password },
    maxRedirects: 0,
  });
  assert.equal(response.status(), 303, await response.text());
  return account;
}

export const openApp = (page) =>
  page.goto(origin + "/", { waitUntil: "networkidle" });
export const accountHeaders = ({ id }) => ({ "x-kanken-account": id, origin });
export async function progress(page, account) {
  const draft = await page.evaluate((id) => {
    const raw = localStorage.getItem("kanken.sync.v1." + id);
    return raw && JSON.parse(raw).progress;
  }, account.id);
  if (draft) return draft;
  const response = await page.request.get(origin + "/api/progress", {
    headers: accountHeaders(account),
  });
  assert.ok(response.ok());
  return (await response.json()).progress;
}
