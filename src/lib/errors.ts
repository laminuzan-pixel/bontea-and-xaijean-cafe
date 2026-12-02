import { strings } from "./strings";

export type ErrorCode = keyof typeof strings.errors;

/** An edit rejected for a reason the user can fix. Only the code travels (e.g. in ?error=), never free text. */
export class UserError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
  }
}

/** A trimmed, non-blank name. */
export const required = (value: string) => {
  const v = value.trim();
  if (!v) throw new UserError("nameRequired");
  return v;
};

/** A money amount: whole centavos, zero or more. */
export const centavos = (n: number) => {
  if (!Number.isInteger(n) || n < 0) throw new UserError("badPrice");
  return n;
};

/** Copy for an ?error= code, or null for anything we didn't send. */
export const errorMessage = (code: string | undefined): string | null =>
  code && Object.hasOwn(strings.errors, code) ? strings.errors[code as ErrorCode] : null;

export type Result<T> = { ok: true; value: T } | { ok: false; error: ErrorCode };

/**
 * For server actions called from client components: thrown errors reach the browser without their message in
 * production, so a UserError comes back as its code instead.
 */
export async function attempt<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await fn() };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.code };
    throw e;
  }
}
