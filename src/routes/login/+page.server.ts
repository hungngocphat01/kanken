import { fail, redirect } from "@sveltejs/kit";
import { db } from "$lib/server/db";
import { allowLogin, signIn } from "$lib/server/auth";
import {
  hashPassword,
  verifyPassword,
  passwordSchema,
  usernameSchema,
} from "$lib/server/credentials";
import type { Actions, PageServerLoad } from "./$types";
let dummy: Promise<string> | undefined;
export const load: PageServerLoad = ({ locals, setHeaders }) => {
  setHeaders({ "cache-control": "private, no-store" });
  if (locals.user) redirect(303, "/");
};
export const actions: Actions = {
  default: async (event) => {
    const { request, url } = event;
    if (
      url.protocol !== "https:" &&
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    )
      return fail(400, { code: "https" as const });
    const data = await request.formData();
    const username = usernameSchema.safeParse(data.get("username"));
    const password = passwordSchema.safeParse(data.get("password"));
    if (!username.success || !password.success)
      return fail(400, { code: "invalid" as const });
    if (!(await allowLogin(event.getClientAddress())))
      return fail(429, { code: "limited" as const });
    const { rows } = await db().query<{ id: string; password_hash: string }>(
      "SELECT id,password_hash FROM kanken.accounts WHERE username=$1",
      [username.data],
    );
    const account = rows[0];
    const hash =
      account?.password_hash ??
      (await (dummy ??= hashPassword("unused dummy sign-in password")));
    if (!(await verifyPassword(hash, password.data)) || !account)
      return fail(400, { code: "invalid" as const });
    if (!(await signIn(event, account.id, account.password_hash)))
      return fail(400, { code: "invalid" as const });
    redirect(303, "/");
  },
};
