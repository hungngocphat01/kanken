import { error, redirect } from "@sveltejs/kit";
import { signOut } from "$lib/server/auth";
import type { RequestHandler } from "./$types";
export const POST: RequestHandler = async (event) => {
  if (event.request.headers.get("origin") !== event.url.origin) error(403);
  if (
    !event.locals.user ||
    event.request.headers.get("x-kanken-account") !== event.locals.user.id
  )
    error(401);
  await signOut(event);
  redirect(303, "/login");
};
