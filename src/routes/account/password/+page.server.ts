import { fail, redirect } from "@sveltejs/kit";
import { allowLogin, rotatePassword } from "$lib/server/auth";
import { db } from "$lib/server/db";
import {
  hashPassword,
  newPasswordSchema,
  passwordSchema,
  verifyPassword,
} from "$lib/server/credentials";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ locals, setHeaders }) => {
  if (!locals.user) redirect(303, "/login");
  setHeaders({ "cache-control": "private, no-store" });
  return { username: locals.user.username, account: locals.user.id };
};

export const actions: Actions = {
  default: async (event) => {
    const { locals, request } = event;
    if (!locals.user) redirect(303, "/login");
    const user = locals.user;
    const data = await request.formData();
    if (data.get("account") !== user.id)
      return fail(409, { code: "accountChanged" as const });
    const current = passwordSchema.safeParse(data.get("current"));
    const next = newPasswordSchema.safeParse(data.get("next"));
    if (!current.success) return fail(400, { code: "incorrect" as const });
    if (!next.success) return fail(400, { code: "length" as const });
    if (next.data !== data.get("confirm"))
      return fail(400, { code: "mismatch" as const });
    if (next.data === current.data) return fail(400, { code: "same" as const });
    if (!(await allowLogin("password:" + user.id)))
      return fail(429, { code: "limited" as const });
    const {
      rows: [account],
    } = await db().query<{ password_hash: string }>(
      "SELECT password_hash FROM kanken.accounts WHERE id = $1",
      [user.id],
    );
    if (
      !account ||
      !(await verifyPassword(account.password_hash, current.data))
    )
      return fail(400, { code: "incorrect" as const });
    if (
      !(await rotatePassword(
        event,
        user.id,
        account.password_hash,
        await hashPassword(next.data),
      ))
    )
      return fail(409, { code: "changed" as const });
    return { saved: true };
  },
};
