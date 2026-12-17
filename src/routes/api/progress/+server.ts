import { error, json } from "@sveltejs/kit";
import { writeSchema } from "$lib/progress-schema";
import { readProgress, writeProgress } from "$lib/server/progress";
import type { RequestEvent, RequestHandler } from "./$types";
const headers = { "cache-control": "private, no-store" };

function account(event: RequestEvent) {
  const user = event.locals.user;
  if (!user || event.request.headers.get("x-kanken-account") !== user.id)
    error(401);
  return user.id;
}
export const GET: RequestHandler = async (event) =>
  json(await readProgress(account(event)), { headers });

export const PUT: RequestHandler = async (event) => {
  const id = account(event);
  if (event.request.headers.get("origin") !== event.url.origin) error(403);
  const body = await event.request.json().catch(() => null);
  const input = writeSchema.safeParse(body);
  if (!input.success) error(400);
  const result = await writeProgress(
    id,
    input.data.revision,
    input.data.id,
    input.data.progress,
  );
  return json(result.value, { status: result.ok ? 200 : 409, headers });
};
