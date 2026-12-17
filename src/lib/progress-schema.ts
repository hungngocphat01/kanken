import { z } from "zod";
const answer = z.union([z.boolean(), z.literal("bury"), z.literal("mastered")]);
const task = z.object({
  ids: z
    .array(z.string().regex(/^\p{Script=Han}$/u))
    .min(1)
    .max(2),
  word: z.string().max(80),
  retry: z.literal(true).optional(),
});
const timestamp = z.number().int().min(0).max(8640000000000000);
const result = task
  .extend({
    session: z.number().int().nonnegative(),
    at: timestamp,
    answers: z.array(answer),
  })
  .refine((row) => row.ids.length === row.answers.length);
export const progressSchema = z
  .object({
    settings: z.object({
      grade: z.number().int().min(1).max(6),
      revisit: z.boolean(),
      budget: z.number().int().min(0).max(1026),
      mode: z.enum(["mixed", "compound", "individual"]),
    }),
    extra: z
      .object({ day: timestamp, count: z.number().int().positive() })
      .optional(),
    partial: z.array(answer).max(1).optional(),
    practicing: z.boolean().optional(),
    queue: z.array(task).max(1026),
    events: z.array(result),
    session: z.number().int().nonnegative(),
  })
  .refine(
    (p) =>
      ((!p.practicing && !p.partial?.length) || !!p.queue[0]) &&
      (!p.partial?.length || p.partial.length < p.queue[0].ids.length) &&
      p.events.every((e) => e.session <= p.session),
  );
export const writeSchema = z.object({
  revision: z.number().int().nonnegative(),
  id: z.uuid(),
  progress: progressSchema,
});
