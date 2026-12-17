import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import type { RequestEvent } from "@sveltejs/kit";
export const sessionCookie = "kanken_session";
const lifetime = 60 * 60 * 24 * 30;
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export async function userFor(token: string | undefined) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const { rows } = await db().query<{ id: string; username: string }>(
    `SELECT a.id, a.username FROM kanken.sessions s JOIN kanken.accounts a ON a.id = s.account_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [digest(token)],
  );
  return rows[0] ?? null;
}

function setSession(event: RequestEvent, token: string) {
  event.cookies.set(sessionCookie, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: event.url.protocol === "https:",
    maxAge: lifetime,
  });
}

const expires = () => new Date(Date.now() + lifetime * 1000);

export async function signIn(
  event: RequestEvent,
  id: string,
  passwordHash: string,
) {
  await signOut(event);
  const token = randomBytes(32).toString("hex");
  // Serialize issuance with password changes and reject a stale verified hash.
  const result = await db().query(
    `INSERT INTO kanken.sessions(token_hash, account_id, expires_at)
     SELECT $1, id, $2 FROM kanken.accounts
     WHERE id = $3 AND password_hash = $4 FOR UPDATE`,
    [digest(token), expires(), id, passwordHash],
  );
  if (!result.rowCount) return false;
  setSession(event, token);
  return true;
}

export async function rotatePassword(
  event: RequestEvent,
  id: string,
  currentHash: string,
  replacementHash: string,
) {
  const token = randomBytes(32).toString("hex");
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      "UPDATE kanken.accounts SET password_hash = $3 WHERE id = $1 AND password_hash = $2",
      [id, currentHash, replacementHash],
    );
    if (!result.rowCount) {
      await client.query("ROLLBACK");
      return false;
    }
    await client.query("DELETE FROM kanken.sessions WHERE account_id = $1", [
      id,
    ]);
    await client.query("INSERT INTO kanken.sessions VALUES ($1,$2,$3)", [
      digest(token),
      id,
      expires(),
    ]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  setSession(event, token);
  return true;
}

export async function signOut({ cookies }: RequestEvent) {
  const token = cookies.get(sessionCookie);
  if (token)
    await db().query("DELETE FROM kanken.sessions WHERE token_hash = $1", [
      digest(token),
    ]);
  cookies.delete(sessionCookie, { path: "/" });
}

export async function allowLogin(ip: string) {
  const { rows } = await db().query<{ attempts: number }>(
    `
    INSERT INTO kanken.login_limits VALUES ($1,1, now() + interval '15 minutes')
    ON CONFLICT (bucket) DO UPDATE SET
      attempts = CASE WHEN login_limits.expires_at <= now() THEN 1 ELSE least(login_limits.attempts + 1, 21) END,
      expires_at = CASE WHEN login_limits.expires_at <= now() THEN excluded.expires_at ELSE login_limits.expires_at END
    RETURNING attempts`,
    [digest(ip)],
  );
  return rows[0].attempts <= 20;
}
