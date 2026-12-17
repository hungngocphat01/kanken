import { hash, verify } from "@node-rs/argon2";
import { z } from "zod";
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.-]{2,48}$/);
export const passwordSchema = z.string().min(1).max(256);
export const newPasswordSchema = passwordSchema.min(12);
export const hashPassword = (password: string) =>
  hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
export const verifyPassword = verify;
