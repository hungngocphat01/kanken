import { db } from "./db";
import type { Progress } from "$lib/study";
import type { Snapshot } from "$lib/snapshot";

type Row = {
  revision: number;
  updated_at: Date | null;
  last_write: string | null;
  document: Progress | null;
};
const snapshot = (row?: Row): Snapshot => ({
  revision: row?.revision ?? 0,
  updatedAt: row?.updated_at?.toISOString() ?? null,
  progress: row?.document ?? null,
});

export async function readProgress(account: string) {
  const { rows } = await db().query<Row>(
    "SELECT * FROM kanken.progress WHERE account_id = $1",
    [account],
  );
  return snapshot(rows[0]);
}

export async function writeProgress(
  account: string,
  revision: number,
  id: string,
  progress: Progress,
) {
  // Concurrent initialization is safe. Existing snapshots are replaced only by CAS.
  await db().query(
    "INSERT INTO kanken.progress(account_id) VALUES ($1) ON CONFLICT DO NOTHING",
    [account],
  );
  const { rows } = await db().query<Row>(
    `
    UPDATE kanken.progress SET document = $4, revision = revision + 1,
      updated_at = clock_timestamp(), last_write = $3
    WHERE account_id = $1 AND revision = $2 AND last_write IS DISTINCT FROM $3
    RETURNING *`,
    [account, revision, id, JSON.stringify(progress)],
  );
  if (rows.length) return { ok: true, value: snapshot(rows[0]) };
  const current = await db().query<Row>(
    "SELECT * FROM kanken.progress WHERE account_id = $1",
    [account],
  );
  return {
    ok: current.rows[0].last_write === id,
    value: snapshot(current.rows[0]),
  };
}
