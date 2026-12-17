import { db } from "$lib/server/db";
export async function GET() {
  try {
    const { rowCount } = await db().query(
      "SELECT 1 FROM kanken.migrations WHERE name = '001.sql'",
    );
    return new Response(rowCount ? "ok" : "unavailable", {
      status: rowCount ? 200 : 503,
    });
  } catch {
    return new Response("unavailable", { status: 503 });
  }
}
