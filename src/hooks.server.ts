import { sessionCookie, userFor } from "$lib/server/auth";
import type { Handle } from "@sveltejs/kit";
export const handle: Handle = async ({ event, resolve }) => {
  event.locals.user = await userFor(event.cookies.get(sessionCookie));
  return resolve(event);
};
