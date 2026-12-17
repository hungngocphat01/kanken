import { redirect } from "@sveltejs/kit";
import { readProgress } from "$lib/server/progress";
import type { PageServerLoad } from "./$types";
export const load: PageServerLoad = async ({ locals, setHeaders }) => {
  if (!locals.user) redirect(303, "/login");
  setHeaders({ "cache-control": "private, no-store" });
  return { user: locals.user, snapshot: await readProgress(locals.user.id) };
};
